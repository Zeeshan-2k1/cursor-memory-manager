package cli

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/cache"
	"github.com/cursor-memory-manager/cmm/internal/retry"
	"github.com/cursor-memory-manager/cmm/pkg/detector"
	"github.com/cursor-memory-manager/cmm/internal/gitexec"
	"github.com/spf13/cobra"
)

func cmdHook() *cobra.Command {
	var async bool
	c := &cobra.Command{
		Use:   "hook",
		Short: "Git hook entrypoint (post-commit)",
		Run: func(cmd *cobra.Command, args []string) {
			if !async {
				_ = cmd.Help()
				return
			}
			runHookAsync()
		},
	}
	c.Flags().BoolVar(&async, "async", false, "run ingest pipeline (invoked from post-commit)")
	return c
}

func runHookAsync() {
	repo, err := RepoRoot()
	if err != nil {
		return
	}
	pid, err := RequireProjectID(repo)
	if err != nil {
		_ = AppendUpdateLog(repo, time.Now().Format(time.RFC3339)+" error: "+err.Error())
		return
	}
	diff, err := gitexec.DiffLastCommit(repo)
	if err != nil {
		_ = AppendUpdateLog(repo, time.Now().Format(time.RFC3339)+" git diff error: "+err.Error())
		return
	}
	msg, _ := gitexec.LastCommitMessage(repo)
	author, _ := gitexec.LastCommitAuthor(repo)
	branch, _ := gitexec.CurrentBranch(repo)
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
		"changedFiles": files,
		"classification": map[string]any{
			"priority":            priority,
			"breakingChangeFlags": flags,
		},
		"metadata": map[string]any{
			"author": author,
			"branch": branch,
			"hook":   "post-commit",
		},
	}
	if snap := localSnapshot(pid); snap != "" {
		body["localContextSnapshot"] = snap
	}
	code, msg, err := api.Ingest(nil, body)
	if err != nil || code != 202 {
		_ = retry.Enqueue(body)
		line := fmt.Sprintf("%s ingest failed http=%d err=%v body=%s", time.Now().Format(time.RFC3339), code, err, truncate(msg, 200))
		_ = AppendUpdateLog(repo, line)
		return
	}
	_ = AppendUpdateLog(repo, time.Now().Format(time.RFC3339)+" ingest accepted")
}

func localSnapshot(projectID string) string {
	var summaries []map[string]any
	_ = cache.ReadSummary(projectID, "summaries", &summaries)
	if len(summaries) == 0 {
		return ""
	}
	b, err := json.Marshal(summaries)
	if err != nil {
		return ""
	}
	s := string(b)
	if len(s) > 128000 {
		s = s[:128000]
	}
	return s
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "…"
}
