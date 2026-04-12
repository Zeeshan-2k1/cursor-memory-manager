package cli

import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/cursor-memory-manager/cmm/internal/gitexec"
	"github.com/cursor-memory-manager/cmm/internal/projectfile"
)

// RepoRoot finds git root from current directory or exits.
func RepoRoot() (string, error) {
	wd, err := os.Getwd()
	if err != nil {
		return "", err
	}
	return gitexec.RepoRoot(wd)
}

// LoadProjectState loads .cmm/project.json from repo.
func LoadProjectState(repo string) (projectfile.State, error) {
	return projectfile.Load(repo)
}

// RequireProjectID returns project id from file or CMM_PROJECT_ID.
func RequireProjectID(repo string) (string, error) {
	if id := config.LoadProjectIDFromEnv(); id != "" {
		return id, nil
	}
	st, err := projectfile.Load(repo)
	if err != nil {
		return "", err
	}
	if st.ProjectID == "" {
		return "", fmt.Errorf("no project id: run cmm init or set CMM_PROJECT_ID")
	}
	return st.ProjectID, nil
}

// MemoryBankDir returns memory-bank path.
func MemoryBankDir(repo string) string {
	return filepath.Join(repo, "memory-bank")
}

// AppendUpdateLog appends a line to memory-bank/.update-log.
func AppendUpdateLog(repo, line string) error {
	dir := MemoryBankDir(repo)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	p := filepath.Join(dir, ".update-log")
	f, err := os.OpenFile(p, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = fmt.Fprintln(f, line)
	return err
}
