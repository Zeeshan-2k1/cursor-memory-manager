// Package cache stores JSON summaries under ~/.cmm/cache/<project-id>/.
package cache

import (
	"encoding/json"
	"os"
	"path/filepath"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

// Dir returns cache directory for a project UUID.
func Dir(projectID string) string {
	return filepath.Join(config.CMMHome, "cache", projectID)
}

// WriteSummary writes a small JSON file (e.g. sync snapshot).
func WriteSummary(projectID, name string, v any) error {
	d := Dir(projectID)
	if err := os.MkdirAll(d, 0o700); err != nil {
		return err
	}
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(d, name+".json"), data, 0o644)
}

// ReadSummary reads JSON into v.
func ReadSummary(projectID, name string, v any) error {
	p := filepath.Join(Dir(projectID), name+".json")
	data, err := os.ReadFile(p)
	if err != nil {
		return err
	}
	return json.Unmarshal(data, v)
}

// ListJSON returns base names of *.json files in cache dir.
func ListJSON(projectID string) ([]string, error) {
	d := Dir(projectID)
	entries, err := os.ReadDir(d)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	var names []string
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		n := e.Name()
		if filepath.Ext(n) == ".json" {
			names = append(names, n[:len(n)-5])
		}
	}
	return names, nil
}
