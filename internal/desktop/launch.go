package desktop

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/keshon/gektor-desktop/internal/rpc"
)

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
		params, _ = json.Marshal(map[string]string{"action": "list", "path": a.profile})
	}
	if q.Action == "delete" && q.Path == a.profile {
		return nil, fmt.Errorf("switch profiles first")
	}
	result, err := rpc.Profiles(ctx, a.binary, params)
	if err != nil {
		return nil, err
	}
	if changing && q.Action != "delete" {
		var launch struct{ Path string }
		if err := json.Unmarshal(result, &launch); err != nil {
			return nil, err
		}
		a.disconnect()
		a.profile = launch.Path
	}
	return result, nil
}
