package hookinstall

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestInstallPostCommit_idempotent(t *testing.T) {
	tmp := t.TempDir()
	if err := exec.Command("git", "-C", tmp, "init").Run(); err != nil {
		t.Fatal(err)
	}
	if err := InstallPostCommit(tmp); err != nil {
		t.Fatal(err)
	}
	if err := InstallPostCommit(tmp); err != nil {
		t.Fatal(err)
	}
	p := filepath.Join(tmp, ".git", "hooks", "post-commit")
	data, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	s := string(data)
	if !strings.Contains(s, marker) {
		t.Fatal("missing marker")
	}
	c := 0
	if err := exec.Command("sh", p).Run(); err != nil {
		if exitErr, ok := err.(*exec.ExitError); ok {
			c = exitErr.ExitCode()
		} else {
			t.Fatal(err)
		}
	}
	if c != 0 {
		t.Fatalf("hook exit code want 0 got %d", c)
	}
}
