package cli

import (
	"encoding/json"
	"fmt"
	"os"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/cache"
	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/cursor-memory-manager/cmm/internal/projectfile"
	"github.com/cursor-memory-manager/cmm/internal/retry"
	"github.com/cursor-memory-manager/cmm/internal/rules"
	"github.com/spf13/cobra"
)

func cmdSync() *cobra.Command {
	return &cobra.Command{
		Use:   "sync",
		Short: "Flush retry queue and pull latest memory summaries into cache",
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			pid, err := RequireProjectID(repo)
			if err != nil {
				exitErr(err)
			}
			queued, err := retry.Drain()
			if err != nil {
				exitErr(err)
			}
			for _, e := range queued {
				code, msg, err := api.Ingest(nil, e)
				if err != nil || code != 202 {
					_ = retry.Enqueue(e)
					fmt.Fprintf(os.Stderr, "retry flush failed: %d %v %s\n", code, err, truncate(msg, 120))
				}
			}
			if config.SessionJWT() == "" {
				fmt.Println("No session_jwt — skipped memory fetch (set in ~/.cmm/config.yaml for full sync).")
				return
			}
			raw, code, err := api.MemoryList(nil, pid)
			if err != nil || code != 200 {
				fmt.Println("Memory list failed:", err, code, string(raw))
				return
			}
			var parsed struct {
				Entries []struct {
					ID    string   `json:"id"`
					Title string   `json:"title"`
					Type  string   `json:"type"`
					Tags  []string `json:"tags"`
				} `json:"entries"`
			}
			_ = json.Unmarshal(raw, &parsed)
			sums := make([]map[string]any, 0, len(parsed.Entries))
			for _, e := range parsed.Entries {
				sums = append(sums, map[string]any{
					"id":    e.ID,
					"title": e.Title,
					"type":  e.Type,
					"tags":  e.Tags,
				})
			}
			_ = cache.WriteSummary(pid, "summaries", sums)
			st, _ := projectfile.Load(repo)
			rawProj, code, err := api.GetProject(nil, pid)
			if err == nil && code == 200 {
				var pr struct {
					Project struct {
						Name        string   `json:"name"`
						Description string   `json:"description"`
						Stack       []string `json:"stack"`
						Framework   string   `json:"framework"`
						Constraints string   `json:"constraints"`
						CodeStyle   string   `json:"codeStyle"`
					} `json:"project"`
				}
				if json.Unmarshal(rawProj, &pr) == nil {
					meta := rules.Meta{
						ProjectName: pr.Project.Name,
						Description: pr.Project.Description,
						Stack:       pr.Project.Stack,
						Framework:   pr.Project.Framework,
						Constraints: pr.Project.Constraints,
						CodeStyle:   pr.Project.CodeStyle,
					}
					h := rules.HashMeta(meta)
					if h != st.StableMetadataHash {
						_ = rules.WriteFile(repo, meta)
						st.StableMetadataHash = h
						_ = projectfile.Save(repo, st)
					}
				}
			}
			fmt.Println("Sync complete.")
		},
	}
}
