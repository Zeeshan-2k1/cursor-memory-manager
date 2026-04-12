package cli

import (
	"context"
	"encoding/json"
	"fmt"
	"os/exec"
	"runtime"
	"strings"
	"time"

	"github.com/cursor-memory-manager/cmm/internal/api"
	"github.com/cursor-memory-manager/cmm/internal/config"
)

// runDeviceLogin runs the device authorization flow and persists api_key + user to config.
func runDeviceLogin(ctx context.Context) error {
	return deviceLogin(ctx, true)
}

func deviceLogin(ctx context.Context, printInstructions bool) error {
	start, err := api.DeviceAuthStart(ctx)
	if err != nil {
		return err
	}
	if printInstructions {
		fmt.Println()
		fmt.Println("CMM — Cursor Memory Manager")
		fmt.Println("────────────────────────────")
		fmt.Println()
		fmt.Println("Opening browser for login…")
		fmt.Printf("If the browser did not open, visit:\n  %s\n", start.VerificationURL)
		fmt.Printf("Enter this code: %s\n\n", start.UserCode)
		fmt.Println("Waiting for login…")
	}
	_ = openBrowser(start.VerificationURL)

	interval := time.Duration(start.Interval) * time.Second
	if interval < time.Second {
		interval = 3 * time.Second
	}
	deadline := time.Now().Add(time.Duration(start.ExpiresIn) * time.Second)

	var deviceCode = start.DeviceCode

	for time.Now().Before(deadline) {
		raw, code, err := api.DeviceAuthPoll(ctx, deviceCode)
		if err != nil {
			return err
		}
		if code != 200 {
			return fmt.Errorf("device token: HTTP %d: %s", code, string(raw))
		}
		var head struct {
			Status string `json:"status"`
		}
		if err := json.Unmarshal(raw, &head); err != nil {
			return err
		}
		switch head.Status {
		case "pending":
			time.Sleep(interval)
			continue
		case "expired":
			return fmt.Errorf("device authorization expired; run again")
		case "consumed":
			return fmt.Errorf("authorization code already used")
		case "approved":
			var full struct {
				APIKey string `json:"api_key"`
				User   struct {
					ID    string `json:"id"`
					Email string `json:"email"`
				} `json:"user"`
			}
			if err := json.Unmarshal(raw, &full); err != nil {
				return err
			}
			if full.APIKey == "" || full.User.ID == "" {
				return fmt.Errorf("invalid approval response")
			}
			config.SetAPIKey(full.APIKey)
			config.SetUser(full.User.ID, full.User.Email)
			if err := config.Save(); err != nil {
				return err
			}
			if ac, err := api.AgentConfig(ctx); err == nil && ac != nil {
				config.SetHMACKeyID(ac.HMACKeyID)
				_ = config.Save()
			}
			if printInstructions {
				fmt.Printf("✓ Logged in as %s\n\n", full.User.Email)
			}
			return nil
		default:
			return fmt.Errorf("unknown device status: %s", head.Status)
		}
	}
	return fmt.Errorf("device authorization timed out")
}

func openBrowser(url string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	return cmd.Start()
}

func gitRemoteOrigin(repoRoot string) string {
	out, err := exec.Command("git", "-C", repoRoot, "remote", "get-url", "origin").Output()
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(out))
}
