package cli

import (
	"fmt"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/cursor-memory-manager/cmm/internal/retry"
	"github.com/spf13/cobra"
)

func cmdStatus() *cobra.Command {
	return &cobra.Command{
		Use:   "status",
		Short: "Show project link, backend, key prefix, retry queue",
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			st, err := LoadProjectState(repo)
			if err != nil {
				exitErr(err)
			}
			fmt.Println("Repository:", repo)
			if st.ProjectID != "" {
				fmt.Println("Project ID:", st.ProjectID)
			}
			fmt.Println("Backend:", config.BackendURL())
			fmt.Println("API key prefix:", config.KeyPrefix())
			n, err := retry.Len()
			if err != nil {
				fmt.Println("Retry queue:", err)
			} else {
				fmt.Println("Pending retry:", n)
			}
			err = api.Ping(nil)
			if err != nil {
				fmt.Println("Backend reachability: unreachable:", err)
			} else {
				fmt.Println("Backend reachability: ok")
			}
		},
	}
}
