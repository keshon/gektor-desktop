package desktop

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestModelDirectory(t *testing.T) {
	dir := t.TempDir()
	root := filepath.VolumeName(dir) + string(filepath.Separator)
	for model, want := range map[string]string{
		"provider/model":                            "",
		filepath.Join(dir, "model.gguf"):            dir,
		filepath.Join(dir, "deleted", "model.gguf"): root,
	} {
		if got := modelDirectory(model); got != want {
			t.Errorf("modelDirectory(%q) = %q, want %q", model, got, want)
		}
	}
}

func TestPlanLock(t *testing.T) {
	dir := t.TempDir()
	agent, err := New("", []string{"-workspace", dir, "-plan"})
	if err != nil {
		t.Fatal(err)
	}
	settings, err := agent.Configure(false, new(false), nil)
	if err != nil || !settings.Plan || !settings.Locked || settings.Workspace != dir {
		t.Fatal(settings, err)
	}
	_, err = agent.Request(t.Context(), "workflow.run", nil)
	if err == nil {
		t.Fatal("allowed workflow execution from the preview")
	}
}

func TestRunExcludesWorkspaceChange(t *testing.T) {
	agent := Agent{busy: true}
	_, err := agent.Configure(false, new(true), nil)
	if err == nil || agent.settings.Plan {
		t.Fatal("changed mode during run")
	}
}

func TestLaunchProfileFlag(t *testing.T) {
	a, err := New("gektor", []string{"-profile", "local.json"})
	if err != nil || a.profile == "" || len(a.flags) != 0 {
		t.Fatal(a, err)
	}
}

func TestSessionProfileScopedToConversation(t *testing.T) {
	a := &Agent{profile: "default", settings: Settings{Workspace: "same", References: []string{"ref"}}}
	for _, profile := range []string{"bound", ""} {
		settings, err := a.selectLaunch("same", profile)
		if err != nil || len(settings.References) != 1 {
			t.Fatal(settings, err)
		}
		if profile == "" {
			profile = "default"
		}
		if a.activeProfile() != profile {
			t.Fatal(a.activeProfile())
		}
	}
}

func TestApplySettings(t *testing.T) {
	a := Agent{settings: Settings{References: []string{"ref"}}}
	first, err := a.selectLaunch("first", "profile")
	if err != nil || len(first.References) != 1 {
		t.Fatal(first, err)
	}
	zero, err := a.SetStepLimit(0)
	if err != nil || zero.MaxSteps == nil || *zero.MaxSteps != 0 {
		t.Fatal(zero, err)
	}
	again, err := a.SetStepLimit(0)
	if err != nil || again.MaxSteps != zero.MaxSteps {
		t.Fatal("replaced equal settings", err)
	}
	next, err := a.selectLaunch("second", "other")
	if err != nil || len(next.References) != 0 || next.SessionProfile != "other" {
		t.Fatal(next, err)
	}
}

// Stand in for a server that accepts a settings write but never replies.
func TestMain(m *testing.M) {
	if len(os.Args) > 1 && os.Args[1] == "-serve" && os.Getenv("GEKTOR_TEST_STALL") == "1" {
		input := json.NewDecoder(os.Stdin)
		var req struct {
			ID     int
			Method string
		}
		for input.Decode(&req) == nil {
			if req.Method == "process.list" {
				fmt.Printf(`{"id":%d,"result":[]}`+"\n", req.ID)
				continue
			}
			if err := os.WriteFile("waiting", nil, 0600); err != nil {
				os.Exit(1)
			}
		}
		os.Exit(0)
	}
	os.Exit(m.Run())
}

func TestShutdownDuringSettingsWrite(t *testing.T) {
	t.Setenv("GEKTOR_TEST_STALL", "1")
	binary, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	a := Agent{binary: binary, settings: Settings{Workspace: dir}}
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	result := make(chan error, 1)
	go func() {
		_, err := a.Request(ctx, "tools.preferences", json.RawMessage(`{"confirm":true}`))
		result <- err
	}()
	deadline := time.Now().Add(5 * time.Second)
	for {
		if _, err := os.Stat(dir + "/waiting"); err == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("server did not receive settings")
		}
		time.Sleep(10 * time.Millisecond)
	}
	closed := make(chan error, 1)
	go func() { closed <- a.ServiceShutdown() }()
	select {
	case err := <-closed:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(4 * time.Second):
		cancel()
		<-closed
		t.Error("shutdown blocked behind settings")
	}
	if err := <-result; err == nil {
		t.Fatal("missing disconnect error")
	}
}

func TestInternalProfileActionRejected(t *testing.T) {
	a := Agent{}
	_, err := a.Request(t.Context(), "profiles", json.RawMessage(`{"action":"validate"}`))
	if err == nil || !strings.Contains(err.Error(), "unsupported profile action") {
		t.Fatal(err)
	}
}
