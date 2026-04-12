package cli

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/config"
	"github.com/cursor-memory-manager/cmm/internal/hookinstall"
	"github.com/cursor-memory-manager/cmm/internal/projectfile"
	"github.com/cursor-memory-manager/cmm/internal/rules"
	"github.com/spf13/cobra"
)

func cmdInit() *cobra.Command {
	return &cobra.Command{
		Use:   "init",
		Short: "Initialize CMM in this git repository",
		Run: func(cmd *cobra.Command, args []string) {
			repo, err := RepoRoot()
			if err != nil {
				exitErr(err)
			}
			if err := hookinstall.ValidateGitDir(repo); err != nil {
				exitErr(err)
			}
			reader := bufio.NewReader(os.Stdin)
			defaultURL := config.DefaultBackendURL
			if u := config.BackendURL(); u != "" {
				defaultURL = u
			}
			fmt.Printf("Backend URL [press Enter for %s]: ", defaultURL)
			url, _ := reader.ReadString('\n')
			url = strings.TrimSpace(url)
			if url == "" {
				url = defaultURL
			}
			config.SetBackendURL(url)
			if err := config.Save(); err != nil {
				exitErr(err)
			}

			ctx := context.Background()
			if err := runDeviceLogin(ctx); err != nil {
				exitErr(err)
			}

			st, err := selectOrCreateProject(ctx, reader, repo)
			if err != nil {
				exitErr(err)
			}

			if err := os.MkdirAll(filepath.Join(repo, ".cmm"), 0o755); err != nil {
				exitErr(err)
			}
			mb := MemoryBankDir(repo)
			if err := os.MkdirAll(mb, 0o755); err != nil {
				exitErr(err)
			}
			readme := filepath.Join(mb, "README.md")
			if _, err := os.Stat(readme); os.IsNotExist(err) {
				_ = os.WriteFile(readme, []byte("# Memory bank\n\nLocal notes; CMM sync updates approved context in the backend.\n"), 0o644)
			}
			meta := rules.Meta{
				ProjectName: st.ProjectName,
				Description: "—",
				Stack:       nil,
				Constraints: "—",
				CodeStyle:   "—",
			}
			if err := rules.WriteFile(repo, meta); err != nil {
				exitErr(err)
			}
			st.BackendURL = config.BackendURL()
			st.StableMetadataHash = rules.HashMeta(meta)
			if err := projectfile.Save(repo, st); err != nil {
				exitErr(err)
			}
			if err := hookinstall.InstallPostCommit(repo); err != nil {
				exitErr(err)
			}
			mcpURL := strings.TrimRight(config.BackendURL(), "/") + "/mcp"
			key := config.APIKey()
			fmt.Println("\nSetup complete.")
			fmt.Printf("Project linked: %s\n", st.ProjectName)
			fmt.Println("Add this to ~/.cursor/mcp.json (create if needed):")
			fmt.Printf(`{
  "mcpServers": {
    "cmm": {
      "url": %q,
      "headers": {
        "Authorization": "Bearer %s"
      }
    }
  }
}
`, mcpURL, key)
		},
	}
}

func selectOrCreateProject(ctx context.Context, reader *bufio.Reader, repo string) (projectfile.State, error) {
	projects, err := api.ListProjects(ctx)
	if err != nil {
		return projectfile.State{}, err
	}

	if len(projects) == 0 {
		fmt.Println("No projects yet. Creating a new one.")
		return createProjectFlow(ctx, reader, repo)
	}

	fmt.Println("Available projects:")
	for i, p := range projects {
		fmt.Printf("  %d. %s (%s)\n", i+1, p.Name, p.Slug)
	}
	fmt.Println("  c. Create new project")

	fmt.Print("\nSelect project (1-" + fmt.Sprintf("%d", len(projects)) + " or c): ")
	line, _ := reader.ReadString('\n')
	line = strings.TrimSpace(strings.ToLower(line))
	if line == "c" || line == "create" {
		return createProjectFlow(ctx, reader, repo)
	}
	var n int
	if _, err := fmt.Sscanf(line, "%d", &n); err != nil || n < 1 || n > len(projects) {
		return projectfile.State{}, fmt.Errorf("invalid selection")
	}
	p := projects[n-1]
	return projectfile.State{
		ProjectID:   p.ID,
		ProjectName: p.Name,
		ProjectSlug: p.Slug,
		RemoteURL:   gitRemoteOrigin(repo),
	}, nil
}

func createProjectFlow(ctx context.Context, reader *bufio.Reader, repo string) (projectfile.State, error) {
	fmt.Print("Project name: ")
	name, _ := reader.ReadString('\n')
	name = strings.TrimSpace(name)
	if name == "" {
		return projectfile.State{}, fmt.Errorf("project name required")
	}
	fmt.Print("Description (optional): ")
	desc, _ := reader.ReadString('\n')
	desc = strings.TrimSpace(desc)

	body := map[string]any{"name": name}
	if desc != "" {
		body["description"] = desc
	}
	if r := gitRemoteOrigin(repo); r != "" {
		body["remoteUrl"] = r
	}

	raw, code, err := api.CreateProject(ctx, body)
	if err != nil {
		return projectfile.State{}, err
	}
	if code == 400 {
		var errWrap struct {
			Error                    string `json:"error"`
			CreatableOrganizations []struct {
				ID   string `json:"id"`
				Name string `json:"name"`
				Slug string `json:"slug"`
			} `json:"creatableOrganizations"`
		}
		if json.Unmarshal(raw, &errWrap) == nil && errWrap.Error == "organizationId required" && len(errWrap.CreatableOrganizations) > 0 {
			fmt.Println("Choose organization:")
			for i, o := range errWrap.CreatableOrganizations {
				fmt.Printf("  %d. %s (%s)\n", i+1, o.Name, o.Slug)
			}
			fmt.Print("Organization number: ")
			line, _ := reader.ReadString('\n')
			var num int
			_, _ = fmt.Sscanf(strings.TrimSpace(line), "%d", &num)
			if num < 1 || num > len(errWrap.CreatableOrganizations) {
				return projectfile.State{}, fmt.Errorf("invalid organization selection")
			}
			body["organizationId"] = errWrap.CreatableOrganizations[num-1].ID
			raw, code, err = api.CreateProject(ctx, body)
			if err != nil {
				return projectfile.State{}, err
			}
		}
	}
	if code != 201 {
		return projectfile.State{}, fmt.Errorf("create project: HTTP %d: %s", code, string(raw))
	}

	var wrap struct {
		Project struct {
			ID             string `json:"id"`
			Name           string `json:"name"`
			Slug           string `json:"slug"`
			OrganizationID string `json:"organizationId"`
		} `json:"project"`
		WebhookSecret string `json:"webhookSecret"`
	}
	if err := json.Unmarshal(raw, &wrap); err != nil {
		return projectfile.State{}, err
	}
	return projectfile.State{
		ProjectID:     wrap.Project.ID,
		ProjectName:   wrap.Project.Name,
		ProjectSlug:   wrap.Project.Slug,
		RemoteURL:     gitRemoteOrigin(repo),
		WebhookSecret: wrap.WebhookSecret,
	}, nil
}
