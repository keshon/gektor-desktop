package desktop

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/keshon/gektor-desktop/internal/rpc"
)

func (a *Agent) activeProfile() string {
	if a.settings.SessionProfile != "" {
		return a.settings.SessionProfile
	}
	return a.profile
}

func (a *Agent) launchChange(ctx context.Context, params json.RawMessage) (json.RawMessage, error) {
	var q struct{ Action, Path string }
	if err := json.Unmarshal(params, &q); err != nil {
		return nil, err
	}
	switch q.Action {
	case "models":
		return rpc.Profiles(ctx, a.binary, "", params)
	case "", "list":
		a.mu.Lock()
		startup, path := a.startup, a.activeProfile()
		a.mu.Unlock()
		params, _ = json.Marshal(map[string]string{"action": "list", "path": path})
		return rpc.Profiles(ctx, a.binary, startup, params)
	case "activate", "save", "delete":
	default:
		return nil, fmt.Errorf("unsupported profile action %q", q.Action)
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.busy || a.closed {
		return nil, fmt.Errorf("finish the active turn first")
	}
	if q.Action != "delete" && a.settings.SessionProfile != "" && q.Path != a.settings.SessionProfile {
		return nil, fmt.Errorf("this session has a saved profile; start a new session to switch profiles")
	}
	if q.Action == "delete" && (q.Path == a.profile || q.Path == a.activeProfile()) {
		return nil, fmt.Errorf("switch profiles first")
	}
	if err := a.checkProcesses(); err != nil {
		return nil, err
	}
	startup := a.startup
	a.busy = true
	a.mu.Unlock()
	result, err := rpc.Profiles(ctx, a.binary, startup, params)
	a.mu.Lock()
	a.busy = false
	if err != nil {
		return nil, err
	}
	if q.Action == "delete" && q.Path == a.startup {
		a.startup = ""
	}
	if q.Action != "delete" {
		var launch struct{ Path string }
		if err := json.Unmarshal(result, &launch); err != nil {
			return nil, err
		}
		a.disconnect()
		if a.settings.SessionProfile == "" {
			a.profile = launch.Path
		}
	}
	return result, nil
}
