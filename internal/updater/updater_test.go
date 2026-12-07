package updater

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) {
	return f(req)
}

func TestIsNewer(t *testing.T) {
	cases := []struct {
		cur, lat string
		want     bool
	}{
		{"v1.0.0", "v1.0.1", true},
		{"v1.0.0", "v1.1.0", true},
		{"v1.0.0", "v2.0.0", true},
		{"v1.0.1", "v1.0.1", false},
		{"v1.2.0", "v1.1.9", false},
		{"1.0.0", "v1.0.2", true},
		{"v1.0.0-rc1", "v1.0.1", true},
		{"dev", "v1.0.0", false},
	}
	for _, tc := range cases {
		if got := IsNewer(tc.cur, tc.lat); got != tc.want {
			t.Errorf("IsNewer(%q, %q) = %v, want %v", tc.cur, tc.lat, got, tc.want)
		}
	}
}

func TestParseChecksums(t *testing.T) {
	h1 := strings.Repeat("a", 64)
	h2 := strings.Repeat("b", 64)
	body := fmt.Sprintf("# comment\n%s  mintrail-pro-linux-amd64\n%s *mintrail-pro-windows-amd64.exe\n", h1, h2)
	got := ParseChecksums(strings.NewReader(body))
	if got["mintrail-pro-linux-amd64"] != h1 {
		t.Fatalf("expected %s, got %q", h1, got["mintrail-pro-linux-amd64"])
	}
	if got["mintrail-pro-windows-amd64.exe"] != h2 {
		t.Fatalf("expected %s, got %q", h2, got["mintrail-pro-windows-amd64.exe"])
	}
}

func TestCheckAndUpgradeSHA256Verification(t *testing.T) {
	newPayload := []byte("mintrail-new-binary-payload-v9.9.9")
	sum := sha256.Sum256(newPayload)
	validHash := hex.EncodeToString(sum[:])
	assetName := AssetName("pro", runtime.GOOS, runtime.GOARCH)

	tamper := false
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/repos/T5A111/Mintrail/releases/latest":
			_ = json.NewEncoder(w).Encode(githubRelease{
				TagName: "v9.9.9",
				HTMLURL: "https://github.com/T5A111/Mintrail/releases/tag/v9.9.9",
				Body:    "Bug fixes and SQLite pool hardening",
				Assets: []githubAsset{
					{Name: assetName, BrowserDownloadURL: "http://mock.local/download/" + assetName},
					{Name: "checksums-sha256.txt", BrowserDownloadURL: "http://mock.local/download/checksums-sha256.txt"},
				},
			})
		case "/download/checksums-sha256.txt":
			_, _ = fmt.Fprintf(w, "%s  %s\n", validHash, assetName)
		case "/download/" + assetName:
			if tamper {
				_, _ = w.Write([]byte("tampered-bytes"))
				return
			}
			_, _ = w.Write(newPayload)
		default:
			http.NotFound(w, r)
		}
	})

	mockClient := &http.Client{
		Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)
			return rec.Result(), nil
		}),
	}

	checker := &Checker{
		Repo:       DefaultRepo,
		APIBaseURL: "http://mock.local",
		HTTPClient: mockClient,
	}

	info := checker.Check(context.Background(), true)
	if !info.UpdateAvailable || info.LatestVersion != "v9.9.9" {
		t.Fatalf("unexpected Check result: %+v", info)
	}

	tmpDir := t.TempDir()
	target := filepath.Join(tmpDir, "mintrail-test")
	if err := os.WriteFile(target, []byte("old-binary"), 0o755); err != nil {
		t.Fatal(err)
	}

	// 1. Tampered payload must be rejected and original file preserved
	tamper = true
	var buf bytes.Buffer
	if err := checker.Upgrade(context.Background(), UpgradeOptions{
		Edition:    "pro",
		TargetPath: target,
		Out:        &buf,
	}); err == nil || !strings.Contains(err.Error(), "SHA-256 verification FAILED") {
		t.Fatalf("expected SHA-256 failure, got: %v", err)
	}
	stillOld, _ := os.ReadFile(target)
	if string(stillOld) != "old-binary" {
		t.Fatalf("expected original binary untouched after failed checksum, got %q", string(stillOld))
	}

	// 2. Valid payload must verify and atomically replace target
	tamper = false
	buf.Reset()
	if err := checker.Upgrade(context.Background(), UpgradeOptions{
		Edition:    "pro",
		TargetPath: target,
		Out:        &buf,
	}); err != nil {
		t.Fatalf("expected upgrade success, got: %v", err)
	}
	gotNew, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(gotNew, newPayload) {
		t.Fatalf("expected upgraded payload, got %q", string(gotNew))
	}
}
