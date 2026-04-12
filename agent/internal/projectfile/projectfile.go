// Package projectfile reads/writes <repo>/.cmm/project.yaml (preferred) or legacy project.json.
package projectfile

import (
	"encoding/json"
	"os"
	"path/filepath"
	"time"

	"gopkg.in/yaml.v3"
)

const (
	DirName  = ".cmm"
	FileName = "project.yaml"
	// LegacyJSON is read for backward compatibility only.
	LegacyJSON = "project.json"
)

// State is persisted in the repository (safe to commit project id; webhook secret is local-only).
type State struct {
	ProjectID          string `json:"projectId" yaml:"project_id"`
	ProjectName        string `yaml:"project_name,omitempty"`
	ProjectSlug        string `yaml:"project_slug,omitempty"`
	RemoteURL          string `yaml:"remote_url,omitempty"`
	LinkedAt           string `yaml:"linked_at,omitempty"`
	BackendURL         string `json:"backendUrl,omitempty" yaml:"backend_url,omitempty"`
	StableMetadataHash string `json:"stableMetadataHash,omitempty" yaml:"stable_metadata_hash,omitempty"`
	WebhookSecret      string `json:"webhookSecret,omitempty" yaml:"webhook_secret,omitempty"`
}

// PathYAML returns absolute path to .cmm/project.yaml under repoRoot.
func PathYAML(repoRoot string) string {
	return filepath.Join(repoRoot, DirName, FileName)
}

// PathLegacyJSON returns .cmm/project.json path.
func PathLegacyJSON(repoRoot string) string {
	return filepath.Join(repoRoot, DirName, LegacyJSON)
}

// Load reads project.yaml, else project.json, or returns empty state if missing.
func Load(repoRoot string) (State, error) {
	py := PathYAML(repoRoot)
	if data, err := os.ReadFile(py); err == nil {
		var s State
		if err := yaml.Unmarshal(data, &s); err != nil {
			return State{}, err
		}
		return s, nil
	}
	pj := PathLegacyJSON(repoRoot)
	data, err := os.ReadFile(pj)
	if err != nil {
		if os.IsNotExist(err) {
			return State{}, nil
		}
		return State{}, err
	}
	var s State
	if err := json.Unmarshal(data, &s); err != nil {
		return State{}, err
	}
	return s, nil
}

// Save writes project.yaml with 0o644.
func Save(repoRoot string, s State) error {
	dir := filepath.Join(repoRoot, DirName)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	if s.LinkedAt == "" {
		s.LinkedAt = time.Now().UTC().Format(time.RFC3339)
	}
	data, err := yaml.Marshal(&s)
	if err != nil {
		return err
	}
	return os.WriteFile(PathYAML(repoRoot), data, 0o644)
}
