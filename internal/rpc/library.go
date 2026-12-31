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
	return local(ctx, binary, nil, "sessions", "list")
}

func Search(ctx context.Context, binary, query string) (json.RawMessage, error) {
	return local(ctx, binary, nil, "sessions", "search", query)
}

func ManageSession(ctx context.Context, binary, workspace, method string, params json.RawMessage) (json.RawMessage, error) {
	return local(ctx, binary, params, "sessions", "manage", method, workspace)
}

func Profiles(ctx context.Context, binary, startup string, params json.RawMessage) (json.RawMessage, error) {
	args := []string{"profiles", "manage"}
	if startup != "" {
		args = append(args, startup)
	}
	return local(ctx, binary, params, args...)
}

func local(ctx context.Context, binary string, params json.RawMessage, args ...string) (json.RawMessage, error) {
	cmd := exec.CommandContext(ctx, binary, args...)
	hideConsole(cmd)
	cmd.Stdin = bytes.NewReader(params)
	data, err := cmd.Output()
	if err != nil {
		if exit, ok := err.(*exec.ExitError); ok {
			return nil, fmt.Errorf("%s: %s", args[0], strings.TrimSpace(string(exit.Stderr)))
		}
		return nil, err
	}
	if !json.Valid(data) {
		return nil, fmt.Errorf("invalid %s response", args[0])
	}
	return data, nil
}
