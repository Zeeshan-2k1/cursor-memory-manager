package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

// DeviceAuthStartResponse is returned by POST /api/v1/auth/device.
type DeviceAuthStartResponse struct {
	DeviceCode        string `json:"device_code"`
	UserCode          string `json:"user_code"`
	VerificationURL   string `json:"verification_url"`
	ExpiresIn         int    `json:"expires_in"`
	Interval          int    `json:"interval"`
}

// DeviceAuthStart POST /api/v1/auth/device (no auth).
func DeviceAuthStart(ctx context.Context) (*DeviceAuthStartResponse, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	body := map[string]string{"client_id": "cmm-agent"}
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/auth/device", bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := client().Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	var out DeviceAuthStartResponse
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("device start: HTTP %d", resp.StatusCode)
	}
	return &out, nil
}

// DeviceAuthPoll calls POST /api/v1/auth/device/token.
func DeviceAuthPoll(ctx context.Context, deviceCode string) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	raw, err := json.Marshal(map[string]string{"device_code": deviceCode})
	if err != nil {
		return nil, 0, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/auth/device/token", bytes.NewReader(raw))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	return doJSON(req)
}
