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
	index, err := a.Library(ctx)
	if err != nil {
		return Settings{}, err
	}
	var rows []struct {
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
		if a.closed || a.busy {
			return Settings{}, errors.New("finish the active run first")
		}
		if row.Workspace != a.settings.Workspace {
			if err := a.checkProcesses(); err != nil {
				return Settings{}, err
			}
			a.disconnect()
			if a.settings.Workspace != "" {
				a.settings.References = nil
			}
			a.settings.Workspace = row.Workspace
		}
		return a.settings, nil
	}
	return Settings{}, errors.New("saved session not found")
}
