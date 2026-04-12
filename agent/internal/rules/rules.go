// Package rules generates .cursor/rules baseline (stable metadata only).
package rules

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Meta is stable project metadata for rules + hash.
type Meta struct {
	ProjectName string
	Description string
	Stack       []string
	Framework   string
	Constraints string
	CodeStyle   string
}

// Content builds markdown rules file body.
func Content(m Meta) string {
	var b strings.Builder
	name := m.ProjectName
	if name == "" {
		name = "this project"
	}
	fmt.Fprintf(&b, "# %s — CMM managed baseline\n\n", name)
	fmt.Fprintf(&b, "## What this project does\n\n%s\n\n", nonEmpty(m.Description, "—"))
	fmt.Fprintf(&b, "## Stack\n\n%s\n\n", joinStack(m.Stack, m.Framework))
	fmt.Fprintf(&b, "## Hard constraints — never violate\n\n%s\n\n", nonEmpty(m.Constraints, "—"))
	fmt.Fprintf(&b, "## Code style\n\n%s\n\n", nonEmpty(m.CodeStyle, "—"))
	fmt.Fprintf(&b, "## Deeper context\n\nCMM MCP is connected. Ask anything specific — decisions, patterns, gotchas — and context will be retrieved per query.\n")
	return b.String()
}

func nonEmpty(s, fallback string) string {
	if strings.TrimSpace(s) == "" {
		return fallback
	}
	return s
}

func joinStack(stack []string, fw string) string {
	var parts []string
	parts = append(parts, stack...)
	if fw != "" {
		parts = append(parts, fw)
	}
	if len(parts) == 0 {
		return "—"
	}
	return strings.Join(parts, " · ")
}

// HashMeta returns hex sha256 of stable fields for change detection.
func HashMeta(m Meta) string {
	s := m.ProjectName + "\n" + m.Description + "\n" + strings.Join(m.Stack, ",") + "\n" + m.Framework + "\n" + m.Constraints + "\n" + m.CodeStyle
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

// WriteFile writes .cursor/rules/cmm.md (or rules path).
func WriteFile(repoRoot string, m Meta) error {
	dir := filepath.Join(repoRoot, ".cursor", "rules")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	p := filepath.Join(dir, "cmm.md")
	return os.WriteFile(p, []byte(Content(m)), 0o644)
}
