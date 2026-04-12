// Package api calls the CMM backend with net/http and 10s timeouts.
package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/cursor-memory-manager/cmm/internal/hmacsign"
	"github.com/cursor-memory-manager/cmm/internal/stablejson"
)

const timeout = 10 * time.Second

func client() *http.Client {
	return &http.Client{Timeout: timeout}
}

func withCtx(ctx context.Context) (context.Context, context.CancelFunc) {
	if ctx == nil {
		return context.WithTimeout(context.Background(), timeout)
	}
	return context.WithTimeout(ctx, timeout)
}

// Ingest POST /api/v1/ingest with API key + HMAC signature.
func Ingest(ctx context.Context, body map[string]any) (status int, msg string, err error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	secret := config.IngestHMACSecret()
	if secret == "" {
		return 0, "", fmt.Errorf("ingest_hmac_secret (or webhook_secret) not set in ~/.cmm/config.yaml")
	}
	payload := stablejson.Stringify(body)
	sig := hmacsign.SHA256Hex(secret, payload)
	raw, err := json.Marshal(body)
	if err != nil {
		return 0, "", err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/ingest", bytes.NewReader(raw))
	if err != nil {
		return 0, "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+config.APIKey())
	req.Header.Set("X-CMM-Signature", sig)
	if kid := config.HMACKeyID(); kid != "" {
		req.Header.Set("X-CMM-Hmac-Key-Id", kid)
	}
	return do(req)
}

// Retrieve POST /api/v1/retrieve (JWT or API key).
func Retrieve(ctx context.Context, body map[string]any) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, 0, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/retrieve", bytes.NewReader(raw))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	setBearer(req, false)
	return doJSON(req)
}

// Pending GET /api/v1/projects/:id/pending (JWT-only on server).
func Pending(ctx context.Context, projectID string) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	u := fmt.Sprintf("%s/api/v1/projects/%s/pending", config.BackendURL(), projectID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, 0, err
	}
	setBearer(req, true)
	return doJSON(req)
}

// MemoryList GET /api/v1/projects/:id/memory (JWT-only on server).
func MemoryList(ctx context.Context, projectID string) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	u := fmt.Sprintf("%s/api/v1/projects/%s/memory", config.BackendURL(), projectID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, 0, err
	}
	setBearer(req, true)
	return doJSON(req)
}

// CreateSource POST /api/v1/sources (stub on server).
func CreateSource(ctx context.Context, body map[string]any) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, 0, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/sources", bytes.NewReader(raw))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	setBearer(req, true)
	return doJSON(req)
}

func setBearer(req *http.Request, jwtPreferred bool) {
	j := config.SessionJWT()
	k := config.APIKey()
	if jwtPreferred && j != "" {
		req.Header.Set("Authorization", "Bearer "+j)
		return
	}
	if k != "" {
		req.Header.Set("Authorization", "Bearer "+k)
		return
	}
	if j != "" {
		req.Header.Set("Authorization", "Bearer "+j)
	}
}

func do(req *http.Request) (int, string, error) {
	resp, err := client().Do(req)
	if err != nil {
		return 0, "", err
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, string(bytes.TrimSpace(b)), nil
}

func doJSON(req *http.Request) (json.RawMessage, int, error) {
	resp, err := client().Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, resp.StatusCode, err
	}
	return json.RawMessage(b), resp.StatusCode, nil
}

// GetProject GET /api/v1/projects/:id (JWT-only on server).
func GetProject(ctx context.Context, projectID string) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	u := fmt.Sprintf("%s/api/v1/projects/%s", config.BackendURL(), projectID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, 0, err
	}
	setBearer(req, true)
	return doJSON(req)
}

// Ping checks backend reachability with GET /api/v1/projects (may 401 without auth — still "up").
func Ping(ctx context.Context) error {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, config.BackendURL()+"/api/v1/projects", nil)
	if err != nil {
		return err
	}
	setBearer(req, false)
	resp, err := client().Do(req)
	if err != nil {
		return err
	}
	_ = resp.Body.Close()
	return nil
}
