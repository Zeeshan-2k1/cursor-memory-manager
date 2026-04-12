package cli

import (
	"encoding/json"
	"fmt"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/spf13/cobra"
)

func cmdAddSource() *cobra.Command {
	var url, name, file string
	c := &cobra.Command{
		Use:   "add-source",
		Short: "Submit a doc or link for approval (stub if backend not ready)",
		Run: func(cmd *cobra.Command, args []string) {
			if name == "" {
				exitErr(fmt.Errorf("--name is required"))
			}
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			pid, err := RequireProjectID(repo)
			if err != nil {
				exitErr(err)
			}
			body := map[string]any{
				"projectId": pid,
				"name":      name,
			}
			if url != "" {
				body["url"] = url
			}
			if file != "" {
				body["file"] = file
			}
			raw, code, err := api.CreateSource(nil, body)
			if err != nil {
				exitErr(err)
			}
			var stub map[string]any
			_ = json.Unmarshal(raw, &stub)
			if code == 501 {
				fmt.Println("Backend returned stub — source API not implemented yet.")
			}
			fmt.Println(string(raw))
		},
	}
	c.Flags().StringVar(&url, "url", "", "source URL")
	c.Flags().StringVar(&file, "file", "", "local file path")
	c.Flags().StringVar(&name, "name", "", "display name")
	return c
}
