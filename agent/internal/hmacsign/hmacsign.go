// Package hmacsign produces X-CMM-Signature hex digests matching backend/src/lib/hmac.ts.
package hmacsign

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
)

// SHA256Hex returns HMAC-SHA256(secret, payloadUTF8) as lowercase hex.
func SHA256Hex(secret, payload string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write([]byte(payload))
	return hex.EncodeToString(mac.Sum(nil))
}
