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
	a.mu.Lock()
	defer a.mu.Unlock()
	var q struct{ Action, Path string }
	if err := json.Unmarshal(params, &q); err != nil {
		return nil, err
	}
	changing := q.Action != "" && q.Action != "list"
	if changing {
		if a.busy || a.closed {
			return nil, fmt.Errorf("finish the active turn first")
		}
		if err := a.checkProcesses(); err != nil {
			return nil, err
		}
	}
	if !changing {
		params, _ = json.Marshal(map[string]string{"action": "list", "path": a.activeProfile()})
	}
	if changing && q.Action != "delete" && a.settings.SessionProfile != "" && q.Path != a.settings.SessionProfile {
		return nil, fmt.Errorf("this session has a saved profile; start a new session to switch profiles")
	}
	if q.Action == "delete" && (q.Path == a.profile || q.Path == a.activeProfile()) {
		return nil, fmt.Errorf("switch profiles first")
	}
	result, err := rpc.Profiles(ctx, a.binary, a.startup, params)
	if err != nil {
		return nil, err
	}
	if q.Action == "delete" && q.Path == a.startup {
		a.startup = ""
	}
	if changing && q.Action != "delete" {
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
