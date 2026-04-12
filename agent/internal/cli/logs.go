package cli

import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/spf13/cobra"
)

func cmdLogs() *cobra.Command {
	return &cobra.Command{
		Use:   "logs",
		Short: "Print memory-bank/.update-log",
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			p := filepath.Join(MemoryBankDir(repo), ".update-log")
			data, err := os.ReadFile(p)
			if err != nil {
				if os.IsNotExist(err) {
					fmt.Println("(no log yet)")
					return
				}
				exitErr(err)
			}
			os.Stdout.Write(data)
		},
	}
}
