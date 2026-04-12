package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

// AgentConfigResponse from GET /api/v1/agent/config.
type AgentConfigResponse struct {
	HMACKeyID       string   `json:"hmac_key_id"`
	BackendVersion  string   `json:"backend_version"`
	Features        []string `json:"features"`
}

// AgentConfig GET /api/v1/agent/config (Bearer API key).
func AgentConfig(ctx context.Context) (*AgentConfigResponse, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, config.BackendURL()+"/api/v1/agent/config", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+config.APIKey())
	resp, err := client().Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("agent config: HTTP %d: %s", resp.StatusCode, string(b))
	}
	var out AgentConfigResponse
	if err := json.Unmarshal(b, &out); err != nil {
		return nil, err
	}
	return &out, nil
}
