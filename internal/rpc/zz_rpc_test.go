package rpc

import (
	"context"
	"encoding/json"
	"errors"
	"io"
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

	t.Run("profile validation", func(t *testing.T) {
		file := filepath.Join(home, "startup.json")
		validate := func(startup string) error {
			params, err := json.Marshal(map[string]string{"action": "validate", "path": file})
			if err != nil {
				t.Fatal(err)
			}
			_, err = Profiles(t.Context(), binary, startup, params)
			return err
		}
		if err := os.WriteFile(file, []byte(`{"version":1,"name":"Test","provider":{"kind":"llama","model":"Alpha","url":"http://127.0.0.1:19721"},"generation":{"max_tokens":1024}}`), 0600); err != nil {
			t.Fatal(err)
		}
		if err := validate(""); err == nil {
			t.Fatal("trusted arbitrary file")
		}
		if err := validate(file); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte("{"), 0600); err != nil {
			t.Fatal(err)
		}
		if err := validate(file); err == nil {
			t.Fatal("accepted malformed profile")
		}
	})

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

func TestCanceledBeforeSend(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	c := Client{pending: make(map[uint64]chan reply), input: os.Stdout}
	_, err := c.Call(ctx, "process.list", nil)
	if !errors.Is(err, context.Canceled) || c.next != 0 {
		t.Fatal("sent a canceled request", err, c.next)
	}
}

func TestRunWaitsForFinalReply(t *testing.T) {
	r, w := io.Pipe()
	defer w.Close()
	c := Client{pending: make(map[uint64]chan reply), input: w, done: make(chan struct{})}
	c.startWriter()
	defer func() { r.Close(); close(c.done); c.writer.Wait() }()
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	done := make(chan error, 1)
	go func() {
		_, err := c.Call(ctx, "session.resume", nil)
		done <- err
	}()
	var req struct{ ID int }
	if err := json.NewDecoder(r).Decode(&req); err != nil {
		t.Fatal(err)
	}
	cancel()
	select {
	case err := <-done:
		t.Fatal("released active run", err)
	case <-time.After(50 * time.Millisecond):
	}
	if err := c.dispatch(json.RawMessage(`{"id":1,"result":true}`), nil); err != nil {
		t.Fatal(err)
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

func TestBlockedWriteDeadline(t *testing.T) {
	r, w := io.Pipe()
	defer w.Close()
	c := Client{pending: make(map[uint64]chan reply), input: w, done: make(chan struct{})}
	c.startWriter()
	defer func() { r.Close(); close(c.done); c.writer.Wait() }()
	ctx, cancel := context.WithTimeout(t.Context(), 50*time.Millisecond)
	defer cancel()
	guard := time.AfterFunc(time.Second, func() { r.Close() })
	defer guard.Stop()
	_, err := c.Call(ctx, "process.list", nil)
	if !errors.Is(err, context.DeadlineExceeded) {
		t.Fatal(err)
	}
}
