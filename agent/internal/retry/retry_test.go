package retry

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/cursor-memory-manager/cmm/internal/config"
)

func TestEnqueueDrain(t *testing.T) {
	tmp := t.TempDir()
	t.Setenv("CMM_HOME", tmp)
	config.Init()

	e1 := Entry{"projectId": "550e8400-e29b-41d4-a716-446655440000", "diff": "x"}
	if err := Enqueue(e1); err != nil {
		t.Fatal(err)
	}
	n, err := Len()
	if err != nil || n != 1 {
		t.Fatalf("len %d err %v", n, err)
	}
	got, err := Drain()
	if err != nil || len(got) != 1 {
		t.Fatalf("drain %+v err %v", got, err)
	}
	if got[0]["diff"] != "x" {
		t.Fatal(got)
	}
	n, _ = Len()
	if n != 0 {
		t.Fatal("expected empty queue")
	}
	if _, err := os.Stat(filepath.Join(tmp, "retry-queue.json")); err != nil {
		t.Fatal(err)
	}
}
