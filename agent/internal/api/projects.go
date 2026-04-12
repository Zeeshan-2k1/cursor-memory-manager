package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

// ProjectSummary matches backend list item (subset).
type ProjectSummary struct {
	ID             string  `json:"id"`
	Name           string  `json:"name"`
	Slug           string  `json:"slug"`
	Description    string  `json:"description"`
	OrganizationID string  `json:"organizationId"`
	LastCommitAt   *string `json:"lastCommitAt"`
}

// ListProjects GET /api/v1/projects.
func ListProjects(ctx context.Context) ([]ProjectSummary, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, config.BackendURL()+"/api/v1/projects", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+config.APIKey())
	raw, code, err := doJSON(req)
	if err != nil {
		return nil, err
	}
	if code != http.StatusOK {
		return nil, fmt.Errorf("list projects: HTTP %d: %s", code, string(raw))
	}
	var wrap struct {
		Projects []ProjectSummary `json:"projects"`
	}
	if err := json.Unmarshal(raw, &wrap); err != nil {
		return nil, err
	}
	return wrap.Projects, nil
}

// CreateProject POST /api/v1/projects (API key or JWT).
func CreateProject(ctx context.Context, body map[string]any) (json.RawMessage, int, error) {
	ctx, cancel := withCtx(ctx)
	defer cancel()
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, 0, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, config.BackendURL()+"/api/v1/projects", bytes.NewReader(raw))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+config.APIKey())
	return doJSON(req)
}
