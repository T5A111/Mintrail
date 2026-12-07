package webhook

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

const SignatureHeader = "X-Mintrail-Signature"

var (
	ErrInvalidHeader    = errors.New("invalid X-Mintrail-Signature header")
	ErrTimestampExpired = errors.New("webhook timestamp outside tolerance window")
	ErrSignatureMismatch = errors.New("webhook HMAC-SHA256 signature mismatch")
)

// Sign computes a Stripe-style timestamped HMAC-SHA256 signature header:
// `t=<unix>,v1=<hex(HMAC-SHA256(secret, "<unix>.<payload>"))>`.
func Sign(secret string, payload []byte, timestamp time.Time) string {
	ts := strconv.FormatInt(timestamp.UTC().Unix(), 10)
	sig := computeHMAC(secret, ts, payload)
	return fmt.Sprintf("t=%s,v1=%s", ts, sig)
}

// Verify validates the X-Mintrail-Signature header against secret and raw payload bytes
// using constant-time comparison and replay-window protection.
func Verify(secret, header string, payload []byte, now time.Time, tolerance time.Duration) error {
	if secret == "" || header == "" {
		return ErrInvalidHeader
	}
	var tsStr, sigHex string
	for _, part := range strings.Split(header, ",") {
		kv := strings.SplitN(strings.TrimSpace(part), "=", 2)
		if len(kv) != 2 {
			continue
		}
		switch kv[0] {
		case "t":
			tsStr = kv[1]
		case "v1":
			sigHex = kv[1]
		}
	}
	if tsStr == "" || sigHex == "" {
		return ErrInvalidHeader
	}

	tsUnix, err := strconv.ParseInt(tsStr, 10, 64)
	if err != nil {
		return ErrInvalidHeader
	}
	if tolerance > 0 {
		diff := now.UTC().Sub(time.Unix(tsUnix, 0).UTC())
		if diff < 0 {
			diff = -diff
		}
		if diff > tolerance {
			return ErrTimestampExpired
		}
	}

	expected := computeHMAC(secret, tsStr, payload)
	if subtle.ConstantTimeCompare([]byte(expected), []byte(strings.ToLower(sigHex))) != 1 {
		return ErrSignatureMismatch
	}
	return nil
}

func computeHMAC(secret, ts string, payload []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write([]byte(ts))
	_, _ = mac.Write([]byte("."))
	_, _ = mac.Write(payload)
	return hex.EncodeToString(mac.Sum(nil))
}
