// Package rpc owns one GEKTOR process and its JSON lines stream.
package rpc

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os/exec"
	"sync"
	"time"
)

type Client struct {
	cmd    *exec.Cmd
	input  io.WriteCloser
	done   chan struct{}
	out    chan request
	writer sync.WaitGroup

	// mu guards request IDs, replies and terminal failure.
	mu      sync.Mutex
	next    uint64
	pending map[uint64]chan reply
	failure error
}

type reply struct {
	value json.RawMessage
	err   error
}

// Start delivers events in wire order. The caller must close the client.
func Start(binary, workspace string, flags []string, emit func(json.RawMessage)) (*Client, error) {
	args := append([]string{"-serve", "-stream", "-workspace", workspace}, flags...)
	cmd := exec.Command(binary, args...)
	cmd.Dir = workspace
	hideConsole(cmd)
	stderr := new(tail)
	cmd.Stderr = stderr
	input, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		input.Close()
		return nil, err
	}
	err = cmd.Start()
	if err != nil {
		return nil, fmt.Errorf("start GEKTOR: %w", err)
	}

	c := &Client{
		cmd:     cmd,
		input:   input,
		done:    make(chan struct{}),
		pending: make(map[uint64]chan reply),
	}
	c.startWriter()
	go c.read(output, stderr, emit)
	return c, nil
}

type request struct {
	ID     uint64          `json:"id"`
	Method string          `json:"method"`
	Params json.RawMessage `json:"params,omitempty"`
}

// A stalled stdin must not block timed probes or prevent shutdown.
func (c *Client) startWriter() {
	c.out = make(chan request)
	c.writer.Go(func() {
		encoder := json.NewEncoder(c.input)
		for {
			select {
			case q := <-c.out:
				if err := encoder.Encode(q); err != nil {
					c.resolve(q.ID, reply{err: fmt.Errorf("send %s: %w", q.Method, err)})
				}
			case <-c.done:
				return
			}
		}
	})
}

func IsRun(method string) bool {
	return method == "run" || method == "session.resume" || method == "session.fork"
}

func (c *Client) Call(ctx context.Context, method string, params json.RawMessage) (json.RawMessage, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	ch := make(chan reply, 1)
	c.mu.Lock()
	if failure := c.failure; failure != nil {
		c.mu.Unlock()
		return nil, failure
	}
	c.next++
	id := c.next
	c.pending[id] = ch
	c.mu.Unlock()

	defer func() {
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
	}()

	select {
	case c.out <- request{ID: id, Method: method, Params: bytes.Clone(params)}:
		// Once admitted, a turn ends only on reply or disconnect. Stop uses cancel.
		if IsRun(method) {
			r := <-ch
			return r.value, r.err
		}
	case <-ctx.Done():
		return nil, ctx.Err()
	case <-c.done:
		return nil, errors.New("GEKTOR disconnected")
	}

	select {
	case r := <-ch:
		return r.value, r.err
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

func (c *Client) read(output io.Reader, stderr *tail, emit func(json.RawMessage)) {
	defer close(c.done)
	decoder := json.NewDecoder(output)
	var err error
	for {
		var line json.RawMessage
		err = decoder.Decode(&line)
		if err != nil {
			break
		}
		err = c.dispatch(line, emit)
		if err != nil {
			break
		}
	}

	if !errors.Is(err, io.EOF) {
		c.cmd.Process.Kill()
	}
	waitErr := c.cmd.Wait()
	if waitErr != nil {
		err = fmt.Errorf("%w: %s", waitErr, *stderr)
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.failure = fmt.Errorf("GEKTOR disconnected: %w", err)
	for id, ch := range c.pending {
		delete(c.pending, id)
		ch <- reply{err: c.failure}
	}
}

func (c *Client) dispatch(line json.RawMessage, emit func(json.RawMessage)) error {
	var message struct {
		Event  string
		ID     json.RawMessage
		Result json.RawMessage
		Error  *struct{ Message string }
	}
	err := json.Unmarshal(line, &message)
	if err != nil {
		return err
	}
	if message.Event != "" {
		emit(line)
		return nil
	}

	var id uint64
	err = json.Unmarshal(message.ID, &id)
	if err != nil || id == 0 {
		return errors.New("invalid RPC response ID")
	}
	r := reply{value: message.Result}
	if message.Error != nil {
		r.err = errors.New(message.Error.Message)
	}
	c.resolve(id, r)
	return nil
}

func (c *Client) resolve(id uint64, r reply) {
	c.mu.Lock()
	ch := c.pending[id]
	delete(c.pending, id)
	c.mu.Unlock()
	if ch != nil {
		ch <- r
	}
}

func (c *Client) Exited() bool {
	select {
	case <-c.done:
		return true
	default:
		return false
	}
}

// Close signals EOF and waits for the reader to reap the process.
func (c *Client) Close() {
	kill := time.AfterFunc(3*time.Second, func() { c.cmd.Process.Kill() })
	defer kill.Stop()
	c.input.Close()
	<-c.done
	c.writer.Wait()
}

type tail []byte

func (t *tail) Write(p []byte) (int, error) {
	const limit = 4096
	b := append(*t, p...)
	*t = b[max(0, len(b)-limit):]
	return len(p), nil
}
