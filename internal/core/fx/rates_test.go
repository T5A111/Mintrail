package fx

import (
	"context"
	"testing"
)

func TestConvertToUSDUnits(t *testing.T) {
	ctx := context.Background()

	// USD passthrough
	usd, err := ConvertToUSDUnits(ctx, "29.50", "USD")
	if err != nil {
		t.Fatalf("USD convert failed: %v", err)
	}
	if usd.String() != "29500000" {
		t.Fatalf("expected 29500000, got %s", usd.String())
	}

	// TWD conversion (works offline via fallback or live via API)
	twd, err := ConvertToUSDUnits(ctx, "1000", "TWD")
	if err != nil {
		t.Fatalf("TWD convert failed: %v", err)
	}
	// 1000 TWD should be roughly $25 - $40 USD (25_000_000 - 40_000_000)
	if twd.Int64() < 20_000_000 || twd.Int64() > 50_000_000 {
		t.Fatalf("unexpected TWD->USD units: %s", twd.String())
	}

	// Unsupported currency rejected
	if _, err := ConvertToUSDUnits(ctx, "100", "XYZ"); err == nil {
		t.Fatal("expected unsupported currency to fail")
	}
}
