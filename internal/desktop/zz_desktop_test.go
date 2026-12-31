package desktop

import (
	"testing"
)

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
