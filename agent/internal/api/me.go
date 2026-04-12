package api

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

// Me GET /api/v1/auth/me (JWT or API key).
func Me(ctx context.Context) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, config.BackendURL()+"/api/v1/auth/me", nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Authorization", "Bearer "+config.APIKey())
	return doJSON(req)
}

// RevokeSelfAPIKey POST /api/v1/auth/api-key/revoke-self.
func RevokeSelfAPIKey(ctx context.Context) (int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/auth/api-key/revoke-self", nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("Authorization", "Bearer "+config.APIKey())
	resp, err := client().Do(req)
	if err != nil {
		return 0, err
	}
	_ = resp.Body.Close()
	return resp.StatusCode, nil
}
