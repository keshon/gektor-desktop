//go:build !windows

package rpc

import "os/exec"

func hideConsole(cmd *exec.Cmd) {}
