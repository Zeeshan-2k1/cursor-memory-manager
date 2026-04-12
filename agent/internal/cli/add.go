package cli

import (
	"fmt"
	"strings"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/retry"
	"github.com/spf13/cobra"
)

func cmdAdd() *cobra.Command {
	var mtype string
	c := &cobra.Command{
		Use:   "add [text...]",
		Short: "Manually submit context via ingest",
		Args:  cobra.MinimumNArgs(1),
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			pid, err := RequireProjectID(repo)
			if err != nil {
				exitErr(err)
			}
			text := strings.Join(args, " ")
			body := map[string]any{
				"projectId": pid,
				"diff":      "",
				"commitMessage": "manual: " + truncate(text, 1000),
				"changedFiles": []any{},
				"classification": map[string]any{
					"priority": "standard",
					"breakingChangeFlags": []any{},
				},
				"metadata": map[string]any{
					"manual": true,
					"type":   mtype,
					"body":   text,
				},
			}
			code, msg, err := api.Ingest(nil, body)
			if err != nil || code != 202 {
				_ = retry.Enqueue(body)
				exitErr(fmt.Errorf("ingest failed: %d %v %s", code, err, msg))
			}
			fmt.Println("Submitted.")
		},
	}
	c.Flags().StringVar(&mtype, "type", "note", "memory type label (metadata)")
	return c
}
