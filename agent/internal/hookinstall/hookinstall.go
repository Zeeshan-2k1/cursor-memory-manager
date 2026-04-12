// Package hookinstall appends a non-destructive post-commit hook.
package hookinstall

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const marker = "# --- CMM post-commit (do not remove this line) ---"

// InstallPostCommit appends the CMM block to .git/hooks/post-commit (creates if absent).
func InstallPostCommit(repoRoot string) error {
	hookDir := filepath.Join(repoRoot, ".git", "hooks")
	if err := os.MkdirAll(hookDir, 0o755); err != nil {
		return err
	}
	p := filepath.Join(hookDir, "post-commit")
	existing, _ := os.ReadFile(p)
	s := string(existing)
	if strings.Contains(s, marker) {
		return nil
	}
	block := "\n" + marker + "\n" +
		"# Fire-and-forget: never block commits.\n" +
		"command -v cmm >/dev/null 2>&1 && nohup cmm hook --async >/dev/null 2>&1 &\n" +
		"exit 0\n"
	if len(s) > 0 && !strings.HasSuffix(s, "\n") {
		s += "\n"
	}
	newBody := s + block
	return os.WriteFile(p, []byte(newBody), 0o755)
}

// ValidateGitDir checks .git exists.
func ValidateGitDir(repoRoot string) error {
	st, err := os.Stat(filepath.Join(repoRoot, ".git"))
	if err != nil {
		return fmt.Errorf("not a git repository: %w", err)
	}
	if !st.IsDir() {
		return fmt.Errorf(".git is not a directory")
	}
	return nil
}
