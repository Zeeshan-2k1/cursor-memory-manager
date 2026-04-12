package cli

import (
	"fmt"

	"github.com/cursor-memory-manager/cmm/internal/cache"
	"github.com/spf13/cobra"
)

func cmdContext() *cobra.Command {
	return &cobra.Command{
		Use:   "context",
		Short: "Show local cache summary file names",
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			pid, err := RequireProjectID(repo)
			if err != nil {
				exitErr(err)
			}
			names, err := cache.ListJSON(pid)
			if err != nil {
				exitErr(err)
			}
			if len(names) == 0 {
				fmt.Println("No cache files yet — run cmm sync.")
				return
			}
			fmt.Println("Cache entries for", pid+":")
			for _, n := range names {
				fmt.Println(" -", n+".json")
			}
		},
	}
}
