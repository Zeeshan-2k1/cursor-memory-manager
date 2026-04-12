package cli

import (
	"context"
	"fmt"
	"net/http"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/spf13/cobra"
)

func cmdLogout() *cobra.Command {
	return &cobra.Command{
		Use:   "logout",
		Short: "Revoke the current API key and clear local credentials",
		Run: func(cmd *cobra.Command, args []string) {
			if config.APIKey() == "" {
				fmt.Println("Not logged in.")
				return
			}
			ctx := context.Background()
			code, err := api.RevokeSelfAPIKey(ctx)
			if err != nil {
				exitErr(err)
			}
			if code != http.StatusOK {
				fmt.Fprintf(cmd.ErrOrStderr(), "Warning: revoke returned HTTP %d (clearing local config anyway)\n", code)
			}
			config.ClearAuth()
			if err := config.Save(); err != nil {
				exitErr(err)
			}
			fmt.Println("Logged out.")
		},
	}
}
