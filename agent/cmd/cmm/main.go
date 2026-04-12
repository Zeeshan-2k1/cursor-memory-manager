package main

import (
	"os"

	"github.com/cursor-memory-manager/cmm/internal/cli"
)

func main() {
	if err := cli.Execute(); err != nil {
		os.Exit(1)
	}
}
