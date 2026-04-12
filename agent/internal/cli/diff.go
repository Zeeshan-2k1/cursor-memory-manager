package cli

import (
	"encoding/json"
	"fmt"

	"github.com/cursor-memory-manager/cmm/internal/stablejson"
	"github.com/cursor-memory-manager/cmm/pkg/detector"
	"github.com/cursor-memory-manager/cmm/internal/gitexec"
	"github.com/spf13/cobra"
)

func cmdDiff() *cobra.Command {
	var dry bool
	c := &cobra.Command{
		Use:   "diff",
		Short: "Show last commit ingest payload",
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			pid, err := RequireProjectID(repo)
			if err != nil {
				exitErr(err)
			}
			diff, err := gitexec.DiffLastCommit(repo)
			if err != nil {
				exitErr(err)
			}
			msg, _ := gitexec.LastCommitMessage(repo)
			files, _ := gitexec.ChangedFilesLastCommit(repo)
			res := detector.Analyze(diff, files)
			priority := "standard"
			var flags []string
			if res.IsBreaking {
				priority = "high"
				if res.Category != "" {
					flags = append(flags, res.Category+":"+res.Details)
				}
			}
			body := map[string]any{
				"projectId":    pid,
				"diff":         diff,
				"commitMessage": msg,
				"changedFiles": toAnySlice(files),
				"classification": map[string]any{
					"priority":            priority,
					"breakingChangeFlags": flags,
				},
			}
			pretty, _ := json.MarshalIndent(body, "", "  ")
			fmt.Println(string(pretty))
			if dry {
				fmt.Println("stableStringify length:", len(stablejson.Stringify(body)))
			}
		},
	}
	c.Flags().BoolVar(&dry, "dry-run", false, "print payload only (no HTTP)")
	return c
}

func toAnySlice(s []string) []any {
	out := make([]any, len(s))
	for i, v := range s {
		out[i] = v
	}
	return out
}
