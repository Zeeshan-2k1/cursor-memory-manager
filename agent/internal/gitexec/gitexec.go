// Package gitexec runs git via exec (no go-git dependency for minimal surface).
package gitexec

import (
	"bytes"
	"fmt"
	"os/exec"
	"path/filepath"
	"strings"
)

const maxDiff = 8000

// RepoRoot returns absolute path from git rev-parse --show-toplevel.
func RepoRoot(dir string) (string, error) {
	cmd := exec.Command("git", "-C", dir, "rev-parse", "--show-toplevel")
	var out, stderr bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		msg := strings.TrimSpace(stderr.String())
		if msg != "" {
			return "", fmt.Errorf("%s (cd into a git clone or run `git init` first)", msg)
		}
		return "", fmt.Errorf("git rev-parse failed: %w", err)
	}
	return strings.TrimSpace(out.String()), nil
}

// DiffLastCommit returns git diff HEAD~1 HEAD truncated to maxDiff runes/bytes.
func DiffLastCommit(dir string) (string, error) {
	cmd := exec.Command("git", "-C", dir, "diff", "HEAD~1", "HEAD")
	var out bytes.Buffer
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		return "", err
	}
	s := out.String()
	if len(s) > maxDiff {
		s = s[:maxDiff]
	}
	return s, nil
}

// LastCommitMessage returns git log -1 --format=%B.
func LastCommitMessage(dir string) (string, error) {
	cmd := exec.Command("git", "-C", dir, "log", "-1", "--format=%B")
	var out bytes.Buffer
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		return "", err
	}
	return strings.TrimSpace(out.String()), nil
}

// LastCommitAuthor returns git log -1 --format=%an <%ae>.
func LastCommitAuthor(dir string) (string, error) {
	cmd := exec.Command("git", "-C", dir, "log", "-1", "--format=%an <%ae>")
	var out bytes.Buffer
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		return "", err
	}
	return strings.TrimSpace(out.String()), nil
}

// CurrentBranch returns git branch --show-current.
func CurrentBranch(dir string) (string, error) {
	cmd := exec.Command("git", "-C", dir, "branch", "--show-current")
	var out bytes.Buffer
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		return "", err
	}
	return strings.TrimSpace(out.String()), nil
}

// ChangedFilesLastCommit returns paths from git diff-tree --no-commit-id --name-only -r HEAD.
func ChangedFilesLastCommit(dir string) ([]string, error) {
	cmd := exec.Command("git", "-C", dir, "diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD")
	var out bytes.Buffer
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		return nil, err
	}
	var files []string
	for _, line := range strings.Split(strings.TrimSpace(out.String()), "\n") {
		line = strings.TrimSpace(line)
		if line != "" {
			files = append(files, filepath.ToSlash(line))
		}
	}
	return files, nil
}
