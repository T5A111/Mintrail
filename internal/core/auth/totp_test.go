package auth

import (
	"strings"
	"testing"
	"time"
)

func TestTOTPGenerateAndVerify(t *testing.T) {
	secret, err := GenerateTOTPSecret()
	if err != nil {
		t.Fatalf("GenerateTOTPSecret: %v", err)
	}
	if len(secret) < 16 {
		t.Fatalf("expected base32 secret >= 16 chars, got %q", secret)
	}

	now := time.Unix(1700000000, 0).UTC()
	code, err := GenerateTOTPAt(secret, now)
	if err != nil {
		t.Fatalf("GenerateTOTPAt: %v", err)
	}
	if !VerifyTOTP(secret, code, now) {
		t.Fatalf("expected valid TOTP code %s", code)
	}
	// Adjacent window (±30s) should succeed
	if !VerifyTOTP(secret, code, now.Add(25*time.Second)) {
		t.Fatalf("expected adjacent window to succeed")
	}
	// Far future should fail
	if VerifyTOTP(secret, code, now.Add(5*time.Minute)) {
		t.Fatalf("expected expired TOTP code to fail")
	}
	// Wrong code should fail
	if VerifyTOTP(secret, "000000", now) && code != "000000" {
		t.Fatalf("expected wrong code to fail")
	}

	uri := BuildTOTPURI("Mintrail", "Admin", secret)
	if !strings.HasPrefix(uri, "otpauth://totp/") || !strings.Contains(uri, "secret="+secret) {
		t.Fatalf("unexpected otpauth URI: %s", uri)
	}
}
