// Package retry persists failed ingest payloads to ~/.cmm/retry-queue.json.
package retry

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

// Entry is one queued ingest body (map for stable re-signing).
type Entry map[string]any

type fileShape struct {
	Entries []Entry `json:"entries"`
}

var mu sync.Mutex

func queuePath() string {
	return filepath.Join(config.CMMHome, "retry-queue.json")
}

// Enqueue appends an entry.
func Enqueue(e Entry) error {
	mu.Lock()
	defer mu.Unlock()
	fs, err := load()
	if err != nil {
		return err
	}
	fs.Entries = append(fs.Entries, e)
	return save(fs)
}

// Len returns queued count.
func Len() (int, error) {
	mu.Lock()
	defer mu.Unlock()
	fs, err := load()
	if err != nil {
		return 0, err
	}
	return len(fs.Entries), nil
}

// Drain returns and clears all entries.
func Drain() ([]Entry, error) {
	mu.Lock()
	defer mu.Unlock()
	fs, err := load()
	if err != nil {
		return nil, err
	}
	out := fs.Entries
	fs.Entries = nil
	if err := save(fs); err != nil {
		return nil, err
	}
	return out, nil
}

func load() (fileShape, error) {
	p := queuePath()
	data, err := os.ReadFile(p)
	if err != nil {
		if os.IsNotExist(err) {
			return fileShape{}, nil
		}
		return fileShape{}, err
	}
	var fs fileShape
	if err := json.Unmarshal(data, &fs); err != nil {
		return fileShape{}, err
	}
	return fs, nil
}

func save(fs fileShape) error {
	if err := os.MkdirAll(config.CMMHome, 0o700); err != nil {
		return err
	}
	data, err := json.MarshalIndent(fs, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(queuePath(), data, 0o644)
}
