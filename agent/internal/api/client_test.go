package api

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

func TestIngest_sendsBearerAndSignature(t *testing.T) {
	tmp := t.TempDir()
	t.Setenv("CMM_HOME", tmp)
	_ = config.Init()
	config.SetBackendURL("http://unused")
	config.SetAPIKey("cmm_dev_sk_testkeynotreal")
	config.SetIngestHMACSecret("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")

	var sawAuth, sawSig string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sawAuth = r.Header.Get("Authorization")
		sawSig = r.Header.Get("X-CMM-Signature")
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer srv.Close()
	config.SetBackendURL(srv.URL)

	body := map[string]any{
		"projectId":    "550e8400-e29b-41d4-a716-446655440000",
		"changedFiles": []any{},
	}
	code, _, err := Ingest(nil, body)
	if err != nil {
		t.Fatal(err)
	}
	if code != 500 {
		t.Fatalf("expected 500 from mock, got %d", code)
	}
	if sawAuth != "Bearer cmm_dev_sk_testkeynotreal" {
		t.Fatal(sawAuth)
	}
	if len(sawSig) != 64 {
		t.Fatalf("signature hex length: %s", sawSig)
	}
}
