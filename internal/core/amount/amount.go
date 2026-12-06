package amount

import (
	"errors"
	"fmt"
	"math/big"
	"strings"
)

// StablecoinDecimals is the standard decimal precision for USDC and USDT on EVM chains.
const StablecoinDecimals = 6

var (
	ErrInvalidAmount = errors.New("invalid decimal amount")
	ErrNonPositive   = errors.New("amount must be greater than zero")
)

// ParseUnits converts a decimal string (e.g. "29.99", "100", "0.5") into smallest integer
// units (*big.Int) for the given number of decimals without ever using float64.
func ParseUnits(decimalStr string, decimals uint8) (*big.Int, error) {
	s := strings.TrimSpace(decimalStr)
	if s == "" {
		return nil, ErrInvalidAmount
	}
	if strings.HasPrefix(s, "-") || strings.HasPrefix(s, "+") {
		if strings.HasPrefix(s, "-") {
			return nil, ErrNonPositive
		}
		s = strings.TrimPrefix(s, "+")
	}

	parts := strings.Split(s, ".")
	if len(parts) > 2 {
		return nil, fmt.Errorf("%w: multiple decimal points", ErrInvalidAmount)
	}

	intPart := parts[0]
	fracPart := ""
	if len(parts) == 2 {
		fracPart = parts[1]
	}

	if intPart == "" && fracPart == "" {
		return nil, ErrInvalidAmount
	}
	if intPart == "" {
		intPart = "0"
	}

	if !isAllDigits(intPart) || !isAllDigits(fracPart) {
		return nil, fmt.Errorf("%w: non-digit characters", ErrInvalidAmount)
	}

	dec := int(decimals)
	if len(fracPart) > dec {
		// Allow trailing zeros beyond precision? Reject strictly to prevent silent truncation.
		trimmed := strings.TrimRight(fracPart, "0")
		if len(trimmed) > dec {
			return nil, fmt.Errorf("%w: exceeds %d decimal places", ErrInvalidAmount, decimals)
		}
		fracPart = trimmed
	}

	paddedFrac := fracPart + strings.Repeat("0", dec-len(fracPart))
	combined := strings.TrimLeft(intPart+paddedFrac, "0")
	if combined == "" {
		return big.NewInt(0), nil
	}

	val, ok := new(big.Int).SetString(combined, 10)
	if !ok {
		return nil, ErrInvalidAmount
	}
	return val, nil
}

// ParsePositiveUnits parses a decimal string and enforces value > 0.
func ParsePositiveUnits(decimalStr string, decimals uint8) (*big.Int, error) {
	v, err := ParseUnits(decimalStr, decimals)
	if err != nil {
		return nil, err
	}
	if v.Sign() <= 0 {
		return nil, ErrNonPositive
	}
	return v, nil
}

// ParseRawUnits parses a base-10 integer string stored in SQLite (e.g. "29990000") into *big.Int.
func ParseRawUnits(raw string) (*big.Int, error) {
	s := strings.TrimSpace(raw)
	if s == "" || !isAllDigits(s) {
		return nil, ErrInvalidAmount
	}
	v, ok := new(big.Int).SetString(s, 10)
	if !ok {
		return nil, ErrInvalidAmount
	}
	return v, nil
}

// FormatUnits formats smallest integer units (*big.Int) into a human-readable decimal string
// with at least 2 decimal places (e.g. 29990000 with 6 decimals -> "29.99", 100000000 -> "100.00").
func FormatUnits(units *big.Int, decimals uint8) string {
	if units == nil {
		return "0.00"
	}
	sign := ""
	abs := new(big.Int).Abs(units)
	if units.Sign() < 0 {
		sign = "-"
	}

	dec := int(decimals)
	if dec == 0 {
		return sign + abs.String()
	}

	scale := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(dec)), nil)
	intPart := new(big.Int)
	rem := new(big.Int)
	intPart.QuoRem(abs, scale, rem)

	fracStr := rem.String()
	if len(fracStr) < dec {
		fracStr = strings.Repeat("0", dec-len(fracStr)) + fracStr
	}

	// Trim trailing zeros while preserving at least 2 decimal digits for USD-style display.
	trimmed := strings.TrimRight(fracStr, "0")
	if len(trimmed) < 2 {
		if dec >= 2 {
			trimmed = fracStr[:2]
		} else {
			trimmed = fracStr
		}
	}

	return fmt.Sprintf("%s%s.%s", sign, intPart.String(), trimmed)
}

func isAllDigits(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}
