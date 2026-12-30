package rpc

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"testing"
	"time"
)

func TestSessionRequests(t *testing.T) {
	home := t.TempDir()
	t.Setenv("USERPROFILE", home)
	t.Setenv("HOME", home)
	name := "gektor"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	binary, err := filepath.Abs(filepath.Join("../../build", name))
	if err != nil {
		t.Fatal(err)
	}
	if _, err = os.Stat(binary); os.IsNotExist(err) {
		t.Skip("run build.cmd check to build GEKTOR")
	}

	flags := []string{"-plan", "-backend", "http://127.0.0.1:1"}
	client, err := Start(binary, home, flags, func(json.RawMessage) {})
	if err != nil {
		t.Fatal(err)
	}
	defer client.Close()
	ctx, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()

	var group sync.WaitGroup
	for range 4 {
		group.Go(func() {
			rows, listErr := client.Call(ctx, "session.list", nil)
			if listErr != nil || string(rows) != "[]" {
				t.Errorf("list = %s, %v", rows, listErr)
			}
		})
		group.Go(func() {
			_, openErr := client.Call(ctx, "session.open", json.RawMessage(`{"session_id":"missing","start":1,"count":1}`))
			if openErr == nil {
				t.Error("opened a missing session")
			}
		})
	}
	group.Wait()
	rows, err := client.Call(ctx, "session.list", nil)
	if err != nil || string(rows) != "[]" {
		t.Fatalf("after errors = %s, %v", rows, err)
	}
}

func TestGateDoesNotConsumeReply(t *testing.T) {
	var event string
	ch := make(chan reply, 1)
	c := Client{pending: map[uint64]chan reply{1: ch}}
	emit := func(line json.RawMessage) { event = string(line) }
	gate := json.RawMessage(`{"event":"awaiting_input","id":"1","kind":"permission"}`)
	err := c.dispatch(gate, emit)
	if err != nil || event != string(gate) || len(c.pending) != 1 {
		t.Fatal("gate consumed a reply", err)
	}
	err = c.dispatch(json.RawMessage(`{"id":1,"result":true}`), emit)
	if err != nil || len(ch) != 1 {
		t.Fatal("missing reply", err)
	}
}
