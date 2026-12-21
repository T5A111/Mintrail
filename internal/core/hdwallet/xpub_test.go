package hdwallet_test

import (
	"errors"
	"strings"
	"testing"

	"github.com/mintrail/mintrail/internal/core/hdwallet"
)

// Standard BIP-32 Test Vector 1 (from BIP-0032 specification)
// Master seed: 000102030405060708090a0b0c0d0e0f
// Master xpub: xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8
// Master xprv: xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi
const (
	testVectorXPub = "xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8"
	testVectorXPrv = "xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi"
)

func TestParseXPubRejectsPrivateKey(t *testing.T) {
	_, err := hdwallet.ParseXPub(testVectorXPrv)
	if !errors.Is(err, hdwallet.ErrPrivateKeyRejected) {
		t.Fatalf("expected ErrPrivateKeyRejected for xprv, got %v", err)
	}
}

func TestParseXPubRejectsCorruptedChecksum(t *testing.T) {
	corrupted := testVectorXPub[:len(testVectorXPub)-1] + "9"
	if _, err := hdwallet.ParseXPub(corrupted); err == nil {
		t.Fatalf("expected error for corrupted xpub checksum")
	}
}

func TestDeriveEVMAddressDeterministicAndUnique(t *testing.T) {
	addr0a, err := hdwallet.DeriveEVMAddress(testVectorXPub, 0)
	if err != nil {
		t.Fatalf("DeriveEVMAddress(0) failed: %v", err)
	}
	addr0b, err := hdwallet.DeriveEVMAddress(testVectorXPub, 0)
	if err != nil {
		t.Fatalf("DeriveEVMAddress(0) second call failed: %v", err)
	}
	if addr0a != addr0b {
		t.Fatalf("expected deterministic derivation, got %s vs %s", addr0a, addr0b)
	}
	if !strings.HasPrefix(addr0a, "0x") || len(addr0a) != 42 {
		t.Fatalf("invalid EVM address format: %s", addr0a)
	}

	seen := make(map[string]bool)
	addrs, err := hdwallet.PreviewAddresses(testVectorXPub, 5)
	if err != nil {
		t.Fatalf("PreviewAddresses failed: %v", err)
	}
	if len(addrs) != 5 {
		t.Fatalf("expected 5 addresses, got %d", len(addrs))
	}
	if addrs[0] != addr0a {
		t.Fatalf("PreviewAddresses[0]=%s does not match DeriveEVMAddress(0)=%s", addrs[0], addr0a)
	}
	for _, a := range addrs {
		if seen[a] {
			t.Fatalf("duplicate derived address detected: %s", a)
		}
		seen[a] = true
	}
}

func TestDeriveHardenedIndexRejected(t *testing.T) {
	key, err := hdwallet.ParseXPub(testVectorXPub)
	if err != nil {
		t.Fatalf("ParseXPub failed: %v", err)
	}
	if _, err := key.DeriveChild(hdwallet.FirstHardenedChild); !errors.Is(err, hdwallet.ErrHardenedIndex) {
		t.Fatalf("expected ErrHardenedIndex, got %v", err)
	}
}
