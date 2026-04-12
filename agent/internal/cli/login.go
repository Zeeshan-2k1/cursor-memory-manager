package cli

import (
	"bufio"
	"context"
	"fmt"
	"os"
	"strings"

	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/spf13/cobra"
)

func cmdLogin() *cobra.Command {
	return &cobra.Command{
		Use:   "login",
		Short: "Authenticate with the CMM backend (device flow)",
		Run: func(cmd *cobra.Command, args []string) {
			if config.BackendURL() == "" {
				reader := bufio.NewReader(os.Stdin)
				fmt.Printf("Backend URL [press Enter for %s]: ", config.DefaultBackendURL)
				line, _ := reader.ReadString('\n')
				line = strings.TrimSpace(line)
				if line == "" {
					line = config.DefaultBackendURL
				}
				config.SetBackendURL(line)
				if err := config.Save(); err != nil {
					exitErr(err)
				}
			}
			ctx := context.Background()
			if err := runDeviceLogin(ctx); err != nil {
				exitErr(err)
			}
		},
	}
}
