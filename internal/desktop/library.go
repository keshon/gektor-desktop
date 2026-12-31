package desktop

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"github.com/keshon/gektor-desktop/internal/rpc"
)

// Library returns display metadata, never a cross-workspace transcript.
func (a *Agent) Library(ctx context.Context) (json.RawMessage, error) {
	return rpc.Library(ctx, a.binary)
}

func (a *Agent) Search(ctx context.Context, query string) (json.RawMessage, error) {
	return rpc.Search(ctx, a.binary, query)
}

// SelectSession resolves the stored workspace from the ID instead of trusting
// a path supplied by the renderer. The server verifies ownership again on open.
func (a *Agent) SelectSession(ctx context.Context, id string) (Settings, error) {
	if id == "" {
		a.mu.Lock()
		defer a.mu.Unlock()
		return a.selectLaunch(a.settings.Workspace, "")
	}
	index, err := a.Library(ctx)
	if err != nil {
		return Settings{}, err
	}
	var rows []struct {
		Profile   string `json:"launch_profile"`
		ID        string `json:"session_id"`
		Workspace string `json:"workspace"`
	}
	err = json.Unmarshal(index, &rows)
	if err != nil {
		return Settings{}, err
	}
	for _, row := range rows {
		if row.ID != id {
			continue
		}
		info, err := os.Stat(row.Workspace)
		if err != nil || !info.IsDir() || !filepath.IsAbs(row.Workspace) {
			return Settings{}, fmt.Errorf("saved workspace unavailable: %s", row.Workspace)
		}
		a.mu.Lock()
		defer a.mu.Unlock()
		if row.Profile != "" {
			// Trust only managed profiles and the explicit startup path.
			params, _ := json.Marshal(map[string]string{"action": "activate", "path": row.Profile})
			if _, err := rpc.Profiles(ctx, a.binary, a.startup, params); err != nil {
				return Settings{}, err
			}
		}
		return a.selectLaunch(row.Workspace, row.Profile)
	}
	return Settings{}, errors.New("saved session not found")
}

func (a *Agent) selectLaunch(workspace, profile string) (Settings, error) {
	if a.closed || a.busy {
		return Settings{}, errors.New("finish the active run first")
	}
	if workspace != a.settings.Workspace || profile != a.settings.SessionProfile {
		if err := a.checkProcesses(); err != nil {
			return Settings{}, err
		}
		a.disconnect()
		if workspace != a.settings.Workspace && a.settings.Workspace != "" {
			a.settings.References = nil
		}
		a.settings.Workspace = workspace
		a.settings.SessionProfile = profile
	}
	return a.settings, nil
}
