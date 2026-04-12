package detector

import (
	"strings"
	"testing"
)

func TestAnalyze_schema(t *testing.T) {
	cases := []struct {
		name  string
		diff  string
		files []string
	}{
		{
			name: "prisma model",
			diff: `+model User { id String @id }`,
			files: []string{"prisma/schema.prisma"},
		},
		{
			name: "sql alter",
			diff: `ALTER TABLE users DROP COLUMN legacy`,
			files: []string{"db/tweak.sql"},
		},
		{
			name: "exported type in types file",
			diff: `+export interface Payment { id: string }`,
			files: []string{"src/api.types.ts"},
		},
		{
			name: "migration path",
			diff: ` noop `,
			files: []string{"prisma/migrations/20260101_init/migration.sql"},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r := Analyze(tc.diff, tc.files)
			if !r.IsBreaking || r.Category != "schema" {
				t.Fatalf("got %+v", r)
			}
		})
	}
}

func TestAnalyze_api(t *testing.T) {
	cases := []struct {
		name  string
		diff  string
		files []string
	}{
		{
			name: "express",
			diff: `+router.get("/x", handler)`,
			files: []string{"src/routes.ts"},
		},
		{
			name: "openapi",
			diff: `+"paths": {`,
			files: []string{"openapi.yaml"},
		},
		{
			name: "proto rpc",
			diff: ` rpc Ping(PingReq) returns (PingRes);`,
			files: []string{"api/foo.proto"},
		},
		{
			name: "go handler",
			diff: `+http.HandleFunc("/h", h)`,
			files: []string{"main.go"},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r := Analyze(tc.diff, tc.files)
			if !r.IsBreaking || r.Category != "api" {
				t.Fatalf("got %+v", r)
			}
		})
	}
}

func TestAnalyze_config(t *testing.T) {
	diff := strings.Join([]string{
		`-FOO=1`,
		`+FOO=2`,
	}, "\n")
	r := Analyze(diff, []string{".env.example"})
	if !r.IsBreaking || r.Category != "config" {
		t.Fatalf("got %+v", r)
	}

	pj := strings.Join([]string{
		`-    "lodash": "^3.2.0",`,
		`+    "lodash": "^4.0.0",`,
	}, "\n")
	r = Analyze(pj, []string{"package.json"})
	if !r.IsBreaking {
		t.Fatalf("package.json major: got %+v", r)
	}
}

func TestAnalyze_clean(t *testing.T) {
	r := Analyze(`+// comment only`, []string{"README.md"})
	if r.IsBreaking {
		t.Fatalf("unexpected breaking: %+v", r)
	}
}

func TestAnalyze_priority_schemaBeforeAPI(t *testing.T) {
	// SQL hits schema first even if route-like text present later
	diff := `ALTER TABLE t ADD COLUMN x INT` + "\n" + `router.get("/a")`
	r := Analyze(diff, []string{"x.sql", "routes.ts"})
	if r.Category != "schema" {
		t.Fatalf("want schema first, got %+v", r)
	}
}
