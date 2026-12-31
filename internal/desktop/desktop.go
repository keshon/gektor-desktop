// Package desktop connects the local agent window to GEKTOR.
package desktop

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/keshon/gektor-desktop/internal/rpc"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type Settings struct {
	SessionProfile string   `json:"sessionProfile,omitempty"`
	MaxSteps       *int     `json:"maxSteps"`
	Review         bool     `json:"review"`
	References     []string `json:"references"`
	Workspace      string   `json:"workspace"`
	Plan           bool     `json:"plan"`
	Locked         bool     `json:"locked"`
}

type Agent struct {
	binary  string
	ask     string
	flags   []string
	profile string
	startup string

	// mu serializes workspace changes and run admission across Wails calls.
	mu       sync.Mutex
	settings Settings
	client   *rpc.Client
	busy     bool
	closed   bool
}

func New(binary string, args []string) (*Agent, error) {
	a := &Agent{binary: binary}
	for i := 0; i < len(args); i++ {
		arg := args[i]
		key, value, assigned := strings.Cut(arg, "=")
		switch key {
		case "-profile", "--profile", "-workspace", "--workspace", "-read-reference", "--read-reference":
			if !assigned && i+1 < len(args) {
				i++
				value = args[i]
			}
			if value == "" {
				return nil, fmt.Errorf("missing path for %s", key)
			}
			if strings.HasSuffix(key, "read-reference") {
				if !filepath.IsAbs(value) {
					return nil, errors.New("reference path must be absolute")
				}
				a.settings.References = append(a.settings.References, value)
				continue
			}
			path, err := filepath.Abs(value)
			if err != nil {
				return nil, err
			}
			if key == "-profile" || key == "--profile" {
				a.profile = path
				a.startup = path
				continue
			}
			a.settings.Workspace = path
		case "-ask", "--ask":
			if !assigned {
				if i+1 >= len(args) {
					return nil, errors.New("missing -ask rules")
				}
				i++
				value = args[i]
			}
			a.ask = value
		case "-plan", "--plan":
			plan := true
			if assigned {
				parsed, err := strconv.ParseBool(value)
				if err != nil {
					return nil, fmt.Errorf("parse -plan: %w", err)
				}
				plan = parsed
			}
			a.settings.Locked = true
			a.settings.Plan = plan
			a.flags = append(a.flags, arg)
		default:
			a.flags = append(a.flags, arg)
		}
	}
	return a, nil
}

// PickModel selects a model path without opening the file or granting workspace access.
func (a *Agent) PickModel(current string) (string, error) {
	dialog := application.Get().Dialog.OpenFile()
	dialog.SetTitle("Choose model file")
	dialog.AddFilter("GGUF models", "*.gguf")
	dialog.AddFilter("All files", "*.*")
	if dir := modelDirectory(current); dir != "" {
		dialog.SetDirectory(dir)
	}
	return dialog.PromptForSingleSelection()
}

func modelDirectory(current string) string {
	if !filepath.IsAbs(current) {
		return ""
	}
	dir := filepath.Dir(current)
	root := filepath.VolumeName(current) + string(filepath.Separator)
	for _, path := range []string{dir, root} {
		if info, err := os.Stat(path); err == nil && info.IsDir() {
			return path
		}
	}
	return ""
}

// PickFile returns a workspace reference without loading file contents.
func (a *Agent) PickFile() (string, error) {
	a.mu.Lock()
	workspace := a.settings.Workspace
	a.mu.Unlock()
	if workspace == "" {
		return "", errors.New("open a workspace first")
	}

	dialog := application.Get().Dialog.OpenFile()
	dialog.SetDirectory(workspace)
	path, err := dialog.PromptForSingleSelection()
	if err != nil || path == "" {
		return "", err
	}
	relative, err := filepath.Rel(workspace, path)
	if err != nil || !filepath.IsLocal(relative) {
		return "", errors.New("choose a file inside the workspace")
	}
	return filepath.ToSlash(relative), nil
}

// Reference adds a directory via the native picker or revokes a listed grant.
func (a *Agent) Reference(remove, initial string) (Settings, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.busy || a.closed || a.settings.Workspace == "" {
		return Settings{}, errors.New("select an idle workspace first")
	}
	refs := slices.Clone(a.settings.References)
	if remove == "" {
		dialog := application.Get().Dialog.OpenFile()
		dialog.SetTitle("Grant read-only reference access")
		if initial != "" {
			if !filepath.IsAbs(initial) {
				initial = filepath.Join(a.settings.Workspace, initial)
			}
			dialog.SetDirectory(filepath.Clean(initial))
		}
		dialog.CanChooseDirectories(true)
		dialog.CanChooseFiles(false)
		path, err := dialog.PromptForSingleSelection()
		if err != nil {
			return Settings{}, err
		}
		if path == "" || slices.Contains(refs, path) {
			return a.settings, nil
		}
		refs = append(refs, path)
	} else {
		refs = slices.DeleteFunc(refs, func(path string) bool { return path == remove })
	}
	next := a.settings
	next.References = refs
	return a.applySettings(next)
}

func (a *Agent) SetStepLimit(steps int) (Settings, error) {
	if steps < 0 {
		return Settings{}, errors.New("step limit must be non-negative")
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	next := a.settings
	next.MaxSteps = &steps
	return a.applySettings(next)
}

func (a *Agent) Configure(browse bool, plan, review *bool) (Settings, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.busy || a.closed {
		return Settings{}, errors.New("agent unavailable during a run or shutdown")
	}
	next := a.settings
	if browse {
		dialog := application.Get().Dialog.OpenFile()
		dialog.CanChooseDirectories(true)
		dialog.CanChooseFiles(false)
		path, err := dialog.PromptForSingleSelection()
		if err != nil {
			return Settings{}, err
		}
		if path != "" {
			next.Workspace = path
		}
	}
	if plan != nil && !next.Locked {
		next.Plan = *plan
	}
	if review != nil {
		next.Review = *review
	}
	if next.Workspace != a.settings.Workspace && a.settings.Workspace != "" {
		next.SessionProfile = ""
	}
	return a.applySettings(next)
}

// Caller holds mu. A nil step limit inherits the profile, zero means unlimited.
func (a *Agent) applySettings(next Settings) (Settings, error) {
	if a.closed || a.busy {
		return Settings{}, errors.New("finish the active run first")
	}
	old := a.settings
	if old.Workspace != "" && next.Workspace != old.Workspace {
		next.References = nil
	}
	sameSteps := old.MaxSteps == next.MaxSteps || old.MaxSteps != nil && next.MaxSteps != nil && *old.MaxSteps == *next.MaxSteps
	sameLaunch := old.Workspace == next.Workspace && old.SessionProfile == next.SessionProfile
	sameMode := old.Plan == next.Plan && old.Review == next.Review
	if sameSteps && sameLaunch && sameMode && slices.Equal(old.References, next.References) {
		return old, nil
	}
	if err := a.checkProcesses(); err != nil {
		return Settings{}, err
	}
	a.disconnect()
	a.settings = next
	return next, nil
}

func (a *Agent) Request(ctx context.Context, method string, params json.RawMessage) (json.RawMessage, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	running := rpc.IsRun(method)
	switch method {
	case "profiles":
		return a.launchChange(ctx, params)
	case "tools.preferences", "mcp.manage", "spend.manage", "process.list", "process.inspect", "process.stop", "permission.list", "permission.check", "agent.status", "tools.list", "memory.manage", "input.list", "input.edit", "input.remove":
	case "session.rename", "session.pin", "session.delete":
		var q struct{ Workspace string }
		if err := json.Unmarshal(params, &q); err != nil {
			return nil, err
		}
		a.mu.Lock()
		if a.closed || a.busy {
			a.mu.Unlock()
			return nil, errors.New("finish the active turn first")
		}
		a.busy = true
		a.mu.Unlock()
		defer a.release()
		return rpc.ManageSession(ctx, a.binary, q.Workspace, method, params)
	case "session.compact", "session.open", "session.image", "respond", "cancel", "input.submit", "input.steering":
	default:
		if !running {
			return nil, fmt.Errorf("unsupported method %q", method)
		}
	}

	var settings struct{ Confirm bool }
	if method == "spend.manage" || method == "tools.preferences" {
		if err := json.Unmarshal(params, &settings); err != nil {
			return nil, err
		}
	}
	exclusive := running || settings.Confirm
	client, err := a.acquire(exclusive)
	if err != nil {
		return nil, err
	}
	if exclusive {
		defer a.release()
	}
	if !settings.Confirm {
		return client.Call(ctx, method, params)
	}

	// Keep the launch reserved, but let shutdown close a stalled transport.
	a.mu.Lock()
	err = a.checkProcesses()
	a.mu.Unlock()
	if err != nil {
		return nil, err
	}
	result, err := client.Call(ctx, method, params)
	a.mu.Lock()
	if a.client == client && (err == nil || ctx.Err() != nil) {
		a.disconnect()
	}
	a.mu.Unlock()
	return result, err
}

func (a *Agent) release() {
	a.mu.Lock()
	a.busy = false
	a.mu.Unlock()
}

func (a *Agent) acquire(exclusive bool) (*rpc.Client, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.closed || a.settings.Workspace == "" {
		return nil, errors.New("open a workspace first")
	}
	if exclusive && a.busy {
		return nil, errors.New("already running")
	}

	if a.client != nil && a.client.Exited() {
		a.disconnect()
	}
	if a.client == nil {
		flags := slices.Clone(a.flags)
		if profile := a.activeProfile(); profile != "" {
			flags = append(flags, "-profile", profile)
		}

		if a.settings.MaxSteps != nil {
			flags = append(flags, "-max-steps", strconv.Itoa(*a.settings.MaxSteps))
		}
		rules := a.ask
		if a.settings.Review {
			rules = strings.TrimPrefix(rules+",patch_file=*,write_file=*,move_file=*", ",")
		}
		if rules != "" {
			flags = append(flags, "-ask", rules)
		}
		for _, path := range a.settings.References {
			flags = append(flags, "-read-reference", path)
		}
		if a.settings.Plan && !a.settings.Locked {
			flags = append(flags, "-plan")
		}
		client, err := rpc.Start(a.binary, a.settings.Workspace, flags, func(event json.RawMessage) {
			application.Get().Event.Emit("agent-event", event)
		})
		if err != nil {
			return nil, err
		}
		a.client = client
	}
	if exclusive {
		a.busy = true
	}
	return a.client, nil
}

// Replacing the server also stops its children. Check before changing launch settings.
func (a *Agent) checkProcesses() error {
	if a.client == nil || a.client.Exited() {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	raw, err := a.client.Call(ctx, "process.list", nil)
	if err != nil {
		return err
	}
	var rows []struct{ Exited bool }
	err = json.Unmarshal(raw, &rows)
	if err != nil {
		return err
	}
	for _, row := range rows {
		if !row.Exited {
			return errors.New("stop background processes in /processes before changing launch settings")
		}
	}
	return nil
}

func (a *Agent) disconnect() {
	if a.client != nil {
		a.client.Close()
		a.client = nil
	}
}

func (a *Agent) ServiceShutdown() error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.closed = true
	a.disconnect()
	return nil
}
