package rpc

import (
	"context"
	"encoding/json"
	"fmt"
	"os/exec"
)

// Library reads only the local index, before an agent workspace exists.
func Library(ctx context.Context, binary string) (json.RawMessage, error) {
	cmd := exec.CommandContext(ctx, binary, "sessions", "list")
	hideConsole(cmd)
	index, err := cmd.Output()
	if err != nil {
		return nil, fmt.Errorf("read saved sessions: %w", err)
	}
	if !json.Valid(index) {
		return nil, fmt.Errorf("invalid session index")
	}
	return index, nil
}
