package stablejson

import (
	"testing"

	"github.com/cursor-memory-manager/cmm/internal/hmacsign"
)

func TestStringify_minimalIngestBody(t *testing.T) {
	body := map[string]any{
		"projectId":    "550e8400-e29b-41d4-a716-446655440000",
		"changedFiles": []any{},
	}
	got := Stringify(body)
	want := `{"changedFiles":[],"projectId":"550e8400-e29b-41d4-a716-446655440000"}`
	if got != want {
		t.Fatalf("got %q want %q", got, want)
	}
}

func TestStringify_nestedClassification(t *testing.T) {
	body := map[string]any{
		"projectId":    "550e8400-e29b-41d4-a716-446655440000",
		"changedFiles": []any{},
		"classification": map[string]any{
			"priority":            "high",
			"breakingChangeFlags": []any{"schema"},
		},
	}
	got := Stringify(body)
	// breakingChangeFlags before priority (sorted keys)
	want := `{"changedFiles":[],"classification":{"breakingChangeFlags":["schema"],"priority":"high"},"projectId":"550e8400-e29b-41d4-a716-446655440000"}`
	if got != want {
		t.Fatalf("got %q want %q", got, want)
	}
}

func TestHMAC_matchesNodeReference(t *testing.T) {
	body := map[string]any{
		"projectId":    "550e8400-e29b-41d4-a716-446655440000",
		"changedFiles": []any{},
	}
	payload := Stringify(body)
	secret := "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	sig := hmacsign.SHA256Hex(secret, payload)
	want := "729bd694f6ee35d6573a3216623e014ff35e988501f4a280638f3f5efb812c72"
	if sig != want {
		t.Fatalf("got %s want %s", sig, want)
	}
}
