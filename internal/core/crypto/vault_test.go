package crypto

import (
	"strings"
	"testing"
)

func TestVaultEncryptDecryptAndMask(t *testing.T) {
	v, err := NewVault("super-secret-master-key-for-tests")
	if err != nil {
		t.Fatal(err)
	}
	secret := "demo_provider_secret_credential_value_98765"
	enc, err := v.Encrypt(secret)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(enc, "enc:v1:") || strings.Contains(enc, secret) {
		t.Fatalf("expected encrypted payload, got %q", enc)
	}
	dec, err := v.Decrypt(enc)
	if err != nil {
		t.Fatal(err)
	}
	if dec != secret {
		t.Fatalf("decrypted mismatch: got %q, want %q", dec, secret)
	}

	// Wrong key must fail authentication
	other, _ := NewVault("different-master-key")
	if _, err := other.Decrypt(enc); err == nil {
		t.Fatal("expected decryption failure with wrong master key")
	}

	if got := MaskSecret(secret); got != "demo••••••••8765" {
		t.Fatalf("unexpected mask: %q", got)
	}
}
