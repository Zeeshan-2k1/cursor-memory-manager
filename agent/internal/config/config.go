// Package config loads ~/.cmm/config.yaml via viper.
package config

import (
	"os"
	"path/filepath"
	"strings"

	"github.com/spf13/viper"
)

const (
	DirName  = ".cmm"
	FileName = "config.yaml"
	// DefaultBackendURL is used when the user presses Enter at init (hosted).
	DefaultBackendURL = "https://cmm.app"
)

// Global paths (set by Init).
var (
	HomeDir string
	CMMHome string
)

func init() {
	h, err := os.UserHomeDir()
	if err != nil {
		h = ""
	}
	HomeDir = h
	refreshCMMHome()
}

func refreshCMMHome() {
	if e := os.Getenv("CMM_HOME"); e != "" {
		CMMHome = e
		return
	}
	CMMHome = filepath.Join(HomeDir, DirName)
}

// Init reads global config from ~/.cmm/config.yaml (create dir if missing).
func Init() error {
	refreshCMMHome()
	if err := os.MkdirAll(CMMHome, 0o700); err != nil {
		return err
	}
	viper.SetConfigName(strings.TrimSuffix(FileName, ".yaml"))
	viper.SetConfigType("yaml")
	viper.AddConfigPath(CMMHome)
	_ = viper.ReadInConfig()
	return nil
}

// BackendURL returns base URL without trailing slash.
func BackendURL() string {
	s := viper.GetString("backend_url")
	s = strings.TrimRight(s, "/")
	return s
}

// SetBackendURL persists backend_url.
func SetBackendURL(url string) {
	viper.Set("backend_url", strings.TrimRight(url, "/"))
}

// APIKey returns the raw API key (never log).
func APIKey() string {
	return viper.GetString("api_key")
}

func SetAPIKey(key string) {
	viper.Set("api_key", key)
}

// UserID from auth/me or device flow.
func UserID() string {
	return viper.GetString("user.id")
}

// UserEmail from auth/me or device flow.
func UserEmail() string {
	return viper.GetString("user.email")
}

func SetUser(id, email string) {
	viper.Set("user.id", id)
	viper.Set("user.email", email)
}

// HMACKeyID from GET /api/v1/agent/config (rotation).
func HMACKeyID() string {
	return viper.GetString("hmac_key_id")
}

func SetHMACKeyID(id string) {
	viper.Set("hmac_key_id", id)
}

// ClearAuth removes API key and user (logout).
func ClearAuth() {
	viper.Set("api_key", "")
	viper.Set("user.id", "")
	viper.Set("user.email", "")
	viper.Set("session_jwt", "")
	viper.Set("hmac_key_id", "")
}

// SessionJWT optional dashboard JWT for routes that are JWT-only on the server.
func SessionJWT() string {
	return viper.GetString("session_jwt")
}

func SetSessionJWT(jwt string) {
	viper.Set("session_jwt", jwt)
}

// IngestHMACSecret must match server WEBHOOK_SECRET / CMM_HMAC_SECRET.
func IngestHMACSecret() string {
	if s := os.Getenv("CMM_WEBHOOK_SECRET"); s != "" {
		return s
	}
	if s := viper.GetString("ingest_hmac_secret"); s != "" {
		return s
	}
	return viper.GetString("webhook_secret")
}

func SetIngestHMACSecret(s string) {
	viper.Set("ingest_hmac_secret", s)
}

// KeyPrefix returns first 8 chars of API key for display.
func KeyPrefix() string {
	k := APIKey()
	if len(k) <= 8 {
		return k
	}
	return k[:8]
}

// Save writes config to disk.
func Save() error {
	return viper.WriteConfigAs(filepath.Join(CMMHome, FileName))
}

// LoadProjectIDFromEnv for tests / override.
func LoadProjectIDFromEnv() string {
	return os.Getenv("CMM_PROJECT_ID")
}
