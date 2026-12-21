package auth

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const (
	SessionCookieName = "mintrail_session"
	SessionTTL        = 7 * 24 * time.Hour
)

// HashPassword hashes an admin password with bcrypt.
func HashPassword(password string) (string, error) {
	if len(password) < 8 {
		return "", errors.New("password must be at least 8 characters")
	}
	b, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// VerifyPassword compares a plaintext password against a stored bcrypt hash.
func VerifyPassword(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

// GenerateRandomHex returns n random bytes encoded as lowercase hex.
func GenerateRandomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// GenerateAPIKey creates a new merchant API key (mtr_live_...) along with its SHA-256 hash and display prefix.
func GenerateAPIKey() (plainKey, keyHash, prefix string, err error) {
	secret, err := GenerateRandomHex(24)
	if err != nil {
		return "", "", "", err
	}
	plainKey = "mtr_live_" + secret
	keyHash = HashAPIKey(plainKey)
	prefix = plainKey[:16]
	return plainKey, keyHash, prefix, nil
}

// HashAPIKey computes the SHA-256 hex digest of an API key for constant-time verification.
func HashAPIKey(plainKey string) string {
	sum := sha256.Sum256([]byte(strings.TrimSpace(plainKey)))
	return hex.EncodeToString(sum[:])
}

// VerifyAPIKey checks a plaintext API key against a stored SHA-256 hash in constant time.
func VerifyAPIKey(storedHash, plainKey string) bool {
	if storedHash == "" || plainKey == "" {
		return false
	}
	computed := HashAPIKey(plainKey)
	return subtle.ConstantTimeCompare([]byte(storedHash), []byte(computed)) == 1
}

// IssueSessionToken creates an HMAC-SHA256 signed stateless session token valid for SessionTTL.
func IssueSessionToken(secret string, now time.Time) string {
	exp := now.Add(SessionTTL).Unix()
	payload := fmt.Sprintf("admin:%d", exp)
	sig := signSession(secret, payload)
	return base64.RawURLEncoding.EncodeToString([]byte(payload)) + "." + sig
}

// VerifySessionToken validates the HMAC signature and expiration of a session token.
func VerifySessionToken(secret, token string, now time.Time) bool {
	if secret == "" || token == "" {
		return false
	}
	parts := strings.Split(token, ".")
	if len(parts) != 2 {
		return false
	}
	rawPayload, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return false
	}
	payload := string(rawPayload)
	expectedSig := signSession(secret, payload)
	if subtle.ConstantTimeCompare([]byte(parts[1]), []byte(expectedSig)) != 1 {
		return false
	}

	fields := strings.Split(payload, ":")
	if len(fields) != 2 || fields[0] != "admin" {
		return false
	}
	exp, err := strconv.ParseInt(fields[1], 10, 64)
	if err != nil {
		return false
	}
	return now.Unix() < exp
}

func signSession(secret, payload string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}
