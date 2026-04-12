package cli

import (
	"fmt"
	"os"

	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/spf13/cobra"
)

// Execute runs the cmm CLI.
func Execute() error {
	if err := config.Init(); err != nil {
		return err
	}
	root := &cobra.Command{
		Use:   "cmm",
		Short: "Cursor Memory Manager — local agent",
	}
	root.PersistentFlags().String("backend", "", "override backend base URL")
	root.PersistentPreRunE = func(cmd *cobra.Command, args []string) error {
		b, _ := cmd.Flags().GetString("backend")
		if b != "" {
			config.SetBackendURL(b)
		}
		return nil
	}

	root.AddCommand(
		cmdInit(),
		cmdLogin(),
		cmdLogout(),
		cmdWhoami(),
		cmdHook(),
		cmdStatus(),
		cmdAdd(),
		cmdAddSource(),
		cmdPending(),
		cmdSync(),
		cmdContext(),
		cmdLogs(),
		cmdDiff(),
	)
	return root.Execute()
}

func exitErr(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
