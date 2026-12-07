package amount_test

import (
	"math/big"
	"testing"

	"github.com/mintrail/mintrail/internal/core/amount"
)

func TestParseAndFormatUnits(t *testing.T) {
	tests := []struct {
		in      string
		want    string
		wantFmt string
	}{
		{"0", "0", "0.00"},
		{"1", "1000000", "1.00"},
		{"29.99", "29990000", "29.99"},
		{"0.000001", "1", "0.000001"},
		{"123456789.123456", "123456789123456", "123456789.123456"},
		{"10.50000000", "10500000", "10.50"},
	}

	for _, tc := range tests {
		got, err := amount.ParseUnits(tc.in, amount.StablecoinDecimals)
		if err != nil {
			t.Fatalf("ParseUnits(%q) unexpected error: %v", tc.in, err)
		}
		if got.String() != tc.want {
			t.Errorf("ParseUnits(%q) = %s, want %s", tc.in, got.String(), tc.want)
		}
		if formatted := amount.FormatUnits(got, amount.StablecoinDecimals); formatted != tc.wantFmt {
			t.Errorf("FormatUnits(%s) = %q, want %q", got.String(), formatted, tc.wantFmt)
		}
	}
}

func TestParseUnitsRejectsInvalid(t *testing.T) {
	invalid := []string{"", " ", "-5", "1.2.3", "abc", "1.1234567", "$10"}
	for _, s := range invalid {
		if _, err := amount.ParseUnits(s, amount.StablecoinDecimals); err == nil {
			t.Errorf("ParseUnits(%q) expected error, got nil", s)
		}
	}

	if _, err := amount.ParsePositiveUnits("0.00", amount.StablecoinDecimals); err == nil {
		t.Fatalf("ParsePositiveUnits(0.00) expected error, got nil")
	}

	raw, err := amount.ParseRawUnits("29990000")
	if err != nil || raw.Cmp(big.NewInt(29990000)) != 0 {
		t.Fatalf("ParseRawUnits failed: %v, %v", raw, err)
	}
}
