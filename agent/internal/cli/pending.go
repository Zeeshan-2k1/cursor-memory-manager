package cli

import (
	"encoding/json"
	"fmt"
	"os"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/spf13/cobra"
)

func cmdPending() *cobra.Command {
	return &cobra.Command{
		Use:   "pending",
		Short: "List pending approvals (requires session_jwt in config today)",
		Run: func(cmd *cobra.Command, args []string) {
			if config.SessionJWT() == "" {
				exitErr(fmt.Errorf("set session_jwt in ~/.cmm/config.yaml (dashboard JWT) for this command"))
			}
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			pid, err := RequireProjectID(repo)
			if err != nil {
				exitErr(err)
			}
			raw, code, err := api.Pending(nil, pid)
			if err != nil {
				exitErr(err)
			}
			if code != 200 {
				exitErr(fmt.Errorf("HTTP %d: %s", code, string(raw)))
			}
			var out map[string]any
			_ = json.Unmarshal(raw, &out)
			enc := json.NewEncoder(os.Stdout)
			enc.SetIndent("", "  ")
			_ = enc.Encode(out)
		},
	}
}
