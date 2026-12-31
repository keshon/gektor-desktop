package rpc

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os/exec"
	"strings"
)

// Library reads only the local index, before an agent workspace exists.
func Library(ctx context.Context, binary string) (json.RawMessage, error) {
	return sessions(ctx, binary, "list")
}

func Search(ctx context.Context, binary, query string) (json.RawMessage, error) {
	return sessions(ctx, binary, "search", query)
}

func sessions(ctx context.Context, binary string, args ...string) (json.RawMessage, error) {
	cmd := exec.CommandContext(ctx, binary, append([]string{"sessions"}, args...)...)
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

func Profiles(ctx context.Context, binary, startup string, params json.RawMessage) (json.RawMessage, error) {
	args := []string{"profiles", "manage"}
	if startup != "" {
		args = append(args, startup)
	}
	cmd := exec.CommandContext(ctx, binary, args...)
	hideConsole(cmd)
	cmd.Stdin = bytes.NewReader(params)
	data, err := cmd.Output()
	if err != nil {
		if exit, ok := err.(*exec.ExitError); ok {
			return nil, fmt.Errorf("profile: %s", strings.TrimSpace(string(exit.Stderr)))
		}
		return nil, err
	}
	return data, nil
}
