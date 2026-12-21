package updater

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/mintrail/mintrail/internal/version"
)

const (
	// DefaultRepo is the public GitHub repository hosting Mintrail releases.
	DefaultRepo = "T5A111/Mintrail"
	// DefaultCacheTTL caches release checks to avoid GitHub API rate limits.
	DefaultCacheTTL = 6 * time.Hour
)

// Info describes the current and latest available Mintrail release.
type Info struct {
	CurrentVersion  string `json:"current_version"`
	LatestVersion   string `json:"latest_version"`
	UpdateAvailable bool   `json:"update_available"`
	ReleaseURL      string `json:"release_url"`
	ReleaseNotes    string `json:"release_notes"`
	PublishedAt     string `json:"published_at,omitempty"`
	CheckedAt       string `json:"checked_at,omitempty"`
	Disabled        bool   `json:"disabled"`
	Error           string `json:"error,omitempty"`
}

type githubRelease struct {
	TagName     string        `json:"tag_name"`
	HTMLURL     string        `json:"html_url"`
	Body        string        `json:"body"`
	PublishedAt string        `json:"published_at"`
	Assets      []githubAsset `json:"assets"`
}

type githubAsset struct {
	Name               string `json:"name"`
	BrowserDownloadURL string `json:"browser_download_url"`
	Size               int64  `json:"size"`
}

// Checker queries GitHub Releases with an in-memory TTL cache.
type Checker struct {
	Repo       string
	APIBaseURL string // defaults to "https://api.github.com"
	HTTPClient *http.Client
	CacheTTL   time.Duration
	Disabled   bool

	mu        sync.Mutex
	cached    *Info
	expiresAt time.Time
}

// NewChecker constructs a release checker honoring MINTRAIL_DISABLE_UPDATE_CHECK.
func NewChecker() *Checker {
	disabled := strings.EqualFold(strings.TrimSpace(os.Getenv("MINTRAIL_DISABLE_UPDATE_CHECK")), "true") ||
		strings.TrimSpace(os.Getenv("MINTRAIL_DISABLE_UPDATE_CHECK")) == "1"
	return &Checker{
		Repo:       DefaultRepo,
		APIBaseURL: "https://api.github.com",
		HTTPClient: &http.Client{Timeout: 10 * time.Second},
		CacheTTL:   DefaultCacheTTL,
		Disabled:   disabled,
	}
}

// Check returns the cached or freshly fetched release status.
func (c *Checker) Check(ctx context.Context, forceRefresh bool) Info {
	if c.Disabled {
		return Info{
			CurrentVersion: version.Version,
			Disabled:       true,
		}
	}

	c.mu.Lock()
	if !forceRefresh && c.cached != nil && time.Now().Before(c.expiresAt) {
		out := *c.cached
		c.mu.Unlock()
		return out
	}
	c.mu.Unlock()

	rel, err := c.fetchLatestRelease(ctx)
	nowStr := time.Now().UTC().Format(time.RFC3339)
	if err != nil {
		return Info{
			CurrentVersion: version.Version,
			CheckedAt:      nowStr,
			Error:          err.Error(),
		}
	}

	notes := strings.TrimSpace(rel.Body)
	if len(notes) > 2000 {
		notes = notes[:2000] + "\n..."
	}

	info := Info{
		CurrentVersion:  version.Version,
		LatestVersion:   rel.TagName,
		UpdateAvailable: IsNewer(version.Version, rel.TagName),
		ReleaseURL:      rel.HTMLURL,
		ReleaseNotes:    notes,
		PublishedAt:     rel.PublishedAt,
		CheckedAt:       nowStr,
	}

	ttl := c.CacheTTL
	if ttl <= 0 {
		ttl = DefaultCacheTTL
	}
	c.mu.Lock()
	c.cached = &info
	c.expiresAt = time.Now().Add(ttl)
	c.mu.Unlock()

	return info
}

func (c *Checker) fetchLatestRelease(ctx context.Context) (githubRelease, error) {
	base := strings.TrimRight(c.APIBaseURL, "/")
	if base == "" {
		base = "https://api.github.com"
	}
	repo := c.Repo
	if repo == "" {
		repo = DefaultRepo
	}
	client := c.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 15 * time.Second}
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("%s/repos/%s/releases/latest", base, repo), nil)
	if err != nil {
		return githubRelease{}, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Mintrail/"+version.Version)

	resp, err := client.Do(req)
	if err != nil {
		return githubRelease{}, fmt.Errorf("fetch latest release: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return githubRelease{}, fmt.Errorf("github releases API returned HTTP %d", resp.StatusCode)
	}

	var rel githubRelease
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&rel); err != nil {
		return githubRelease{}, fmt.Errorf("decode release metadata: %w", err)
	}
	if strings.TrimSpace(rel.TagName) == "" {
		return githubRelease{}, errors.New("empty tag_name in release metadata")
	}
	return rel, nil
}

// IsNewer returns true if latest is strictly greater than current using major.minor.patch comparison.
func IsNewer(current, latest string) bool {
	cParts, okC := parseSemver(current)
	lParts, okL := parseSemver(latest)
	if !okC || !okL {
		return false
	}
	for i := 0; i < 3; i++ {
		if lParts[i] > cParts[i] {
			return true
		}
		if lParts[i] < cParts[i] {
			return false
		}
	}
	return false
}

func parseSemver(v string) ([3]int, bool) {
	var out [3]int
	s := strings.TrimSpace(v)
	s = strings.TrimPrefix(s, "v")
	s = strings.TrimPrefix(s, "V")
	if idx := strings.IndexAny(s, "-+"); idx >= 0 {
		s = s[:idx]
	}
	parts := strings.Split(s, ".")
	if len(parts) < 2 || len(parts) > 3 {
		return out, false
	}
	for i := 0; i < len(parts); i++ {
		n, err := strconv.Atoi(parts[i])
		if err != nil || n < 0 {
			return out, false
		}
		out[i] = n
	}
	return out, true
}

// AssetName returns the expected release asset filename for the given edition, OS, and architecture.
func AssetName(edition, goos, goarch string) string {
	prefix := "mintrail"
	if strings.EqualFold(edition, "pro") {
		prefix = "mintrail-pro"
	}
	ext := ""
	if goos == "windows" {
		ext = ".exe"
	}
	return fmt.Sprintf("%s-%s-%s%s", prefix, goos, goarch, ext)
}

// ParseChecksums parses a sha256sum-formatted file ("<hex>  <filename>").
func ParseChecksums(r io.Reader) map[string]string {
	out := make(map[string]string)
	sc := bufio.NewScanner(r)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		hash := strings.ToLower(strings.TrimSpace(fields[0]))
		name := strings.TrimPrefix(strings.TrimSpace(fields[1]), "*")
		if len(hash) == 64 {
			out[name] = hash
		}
	}
	return out
}

// UpgradeOptions controls self-upgrade behavior.
type UpgradeOptions struct {
	Edition    string
	Force      bool
	TargetPath string // defaults to current os.Executable()
	Out        io.Writer
}

// Upgrade downloads the latest release binary, verifies its SHA-256 against checksums-sha256.txt,
// and atomically replaces the current executable on disk.
func (c *Checker) Upgrade(ctx context.Context, opts UpgradeOptions) error {
	out := opts.Out
	if out == nil {
		out = os.Stdout
	}
	downloadClient := &http.Client{Timeout: 5 * time.Minute}
	if c.HTTPClient != nil && c.HTTPClient.Transport != nil {
		downloadClient.Transport = c.HTTPClient.Transport
	}

	_, _ = fmt.Fprintf(out, "Checking latest Mintrail release (current: %s, %s/%s)...\n",
		version.Version, runtime.GOOS, runtime.GOARCH)

	rel, err := c.fetchLatestRelease(ctx)
	if err != nil {
		return err
	}

	if !opts.Force && !IsNewer(version.Version, rel.TagName) {
		_, _ = fmt.Fprintf(out, "Already up to date (%s).\n", version.Version)
		return nil
	}

	wantAsset := AssetName(opts.Edition, runtime.GOOS, runtime.GOARCH)
	fallbackAsset := AssetName("pro", runtime.GOOS, runtime.GOARCH)

	var binAsset *githubAsset
	var checksumAsset *githubAsset
	for i := range rel.Assets {
		a := &rel.Assets[i]
		switch a.Name {
		case wantAsset:
			binAsset = a
		case "checksums-sha256.txt":
			checksumAsset = a
		}
	}
	// If running OSS build and only unified pro binary is published on GitHub Releases, fall back cleanly.
	if binAsset == nil && wantAsset != fallbackAsset {
		for i := range rel.Assets {
			if rel.Assets[i].Name == fallbackAsset {
				binAsset = &rel.Assets[i]
				break
			}
		}
	}
	if binAsset == nil {
		return fmt.Errorf("no release binary found for %s/%s (expected %s); download manually from %s",
			runtime.GOOS, runtime.GOARCH, wantAsset, rel.HTMLURL)
	}
	if checksumAsset == nil {
		return fmt.Errorf("release %s is missing checksums-sha256.txt; refusing unverified upgrade", rel.TagName)
	}

	// 1. Download and parse checksums-sha256.txt
	_, _ = fmt.Fprintf(out, "Fetching checksums-sha256.txt for %s...\n", rel.TagName)
	reqCS, err := http.NewRequestWithContext(ctx, http.MethodGet, checksumAsset.BrowserDownloadURL, nil)
	if err != nil {
		return err
	}
	reqCS.Header.Set("User-Agent", "Mintrail/"+version.Version)
	respCS, err := downloadClient.Do(reqCS)
	if err != nil {
		return fmt.Errorf("download checksums: %w", err)
	}
	defer func() { _ = respCS.Body.Close() }()
	if respCS.StatusCode != http.StatusOK {
		return fmt.Errorf("download checksums returned HTTP %d", respCS.StatusCode)
	}
	checksums := ParseChecksums(io.LimitReader(respCS.Body, 256<<10))
	expectedHash, ok := checksums[binAsset.Name]
	if !ok {
		return fmt.Errorf("checksum for %s not found in checksums-sha256.txt; aborting", binAsset.Name)
	}

	// 2. Resolve target executable path
	targetPath := opts.TargetPath
	if targetPath == "" {
		exe, err := os.Executable()
		if err != nil {
			return fmt.Errorf("locate current executable: %w", err)
		}
		if resolved, err := filepath.EvalSymlinks(exe); err == nil {
			targetPath = resolved
		} else {
			targetPath = exe
		}
	}

	// 3. Download binary to a temporary file in the same directory so rename is atomic
	targetDir := filepath.Dir(targetPath)
	tmpFile, err := os.CreateTemp(targetDir, ".mintrail-upgrade-*")
	if err != nil {
		return fmt.Errorf("create temp file in %s (check write permissions): %w", targetDir, err)
	}
	tmpPath := tmpFile.Name()
	cleanupTmp := true
	defer func() {
		_ = tmpFile.Close()
		if cleanupTmp {
			_ = os.Remove(tmpPath)
		}
	}()

	_, _ = fmt.Fprintf(out, "Downloading %s (%s)...\n", binAsset.Name, rel.TagName)
	reqBin, err := http.NewRequestWithContext(ctx, http.MethodGet, binAsset.BrowserDownloadURL, nil)
	if err != nil {
		return err
	}
	reqBin.Header.Set("User-Agent", "Mintrail/"+version.Version)
	respBin, err := downloadClient.Do(reqBin)
	if err != nil {
		return fmt.Errorf("download binary: %w", err)
	}
	defer func() { _ = respBin.Body.Close() }()
	if respBin.StatusCode != http.StatusOK {
		return fmt.Errorf("download binary returned HTTP %d", respBin.StatusCode)
	}

	hasher := sha256.New()
	if _, err := io.Copy(io.MultiWriter(tmpFile, hasher), respBin.Body); err != nil {
		return fmt.Errorf("write binary: %w", err)
	}
	if err := tmpFile.Close(); err != nil {
		return fmt.Errorf("close temp binary: %w", err)
	}

	actualHash := hex.EncodeToString(hasher.Sum(nil))
	if actualHash != expectedHash {
		return fmt.Errorf("SHA-256 verification FAILED for %s (expected %s, got %s)", binAsset.Name, expectedHash, actualHash)
	}
	_, _ = fmt.Fprintf(out, "SHA-256 verified: %s\n", actualHash)

	if runtime.GOOS != "windows" {
		if err := os.Chmod(tmpPath, 0o755); err != nil {
			return fmt.Errorf("chmod new binary: %w", err)
		}
	}

	// 4. Atomically replace target executable
	if err := replaceBinary(targetPath, tmpPath); err != nil {
		return fmt.Errorf("replace executable: %w", err)
	}
	cleanupTmp = false

	_, _ = fmt.Fprintf(out, "Successfully upgraded Mintrail %s -> %s (%s).\n", version.Version, rel.TagName, targetPath)
	_, _ = fmt.Fprintln(out, "Please restart your Mintrail service (e.g. `systemctl restart mintrail`) to run the new version.")
	return nil
}

func replaceBinary(targetPath, newPath string) error {
	if runtime.GOOS == "windows" {
		oldPath := targetPath + ".old"
		_ = os.Remove(oldPath)
		if _, err := os.Stat(targetPath); err == nil {
			if err := os.Rename(targetPath, oldPath); err != nil {
				return err
			}
		}
		if err := os.Rename(newPath, targetPath); err != nil {
			// Best-effort rollback
			_ = os.Rename(oldPath, targetPath)
			return err
		}
		return nil
	}
	return os.Rename(newPath, targetPath)
}
