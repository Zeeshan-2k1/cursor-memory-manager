package cli

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/spf13/cobra"
)

func cmdWhoami() *cobra.Command {
	return &cobra.Command{
		Use:   "whoami",
		Short: "Show current user and API key prefix",
		Run: func(cmd *cobra.Command, args []string) {
			if config.APIKey() == "" {
				fmt.Println("Not logged in (no api_key in ~/.cmm/config.yaml).")
				return
			}
			fmt.Printf("API key prefix: %s\n", config.KeyPrefix())
			if id := config.UserID(); id != "" {
				fmt.Printf("User ID: %s\n", id)
			}
			if e := config.UserEmail(); e != "" {
				fmt.Printf("Email: %s\n", e)
			}
			raw, code, err := api.Me(context.Background())
			if err != nil {
				exitErr(err)
			}
			if code != 200 {
				fmt.Printf("Backend /auth/me: HTTP %d %s\n", code, string(raw))
				return
			}
			var wrap struct {
				User struct {
					Email string `json:"email"`
					ID    string `json:"id"`
				} `json:"user"`
			}
			if err := json.Unmarshal(raw, &wrap); err != nil {
				exitErr(err)
			}
			fmt.Printf("Backend confirms: %s (%s)\n", wrap.User.Email, wrap.User.ID)
		},
	}
}
