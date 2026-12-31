// Command build assembles the Wails host and the matching GEKTOR executable.
package main

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func main() {
	log.SetFlags(0)
	command := "build"
	if len(os.Args) > 1 {
		command = os.Args[1]
	}
	dir := "build"
	switch command {
	case "build", "check", "start":
	case "dist":
		dir = filepath.Join("dist", "gektor-desktop-"+runtime.GOOS+"-"+runtime.GOARCH)
	default:
		log.Fatal("usage: build [check | dist | start [agent | workflows] [flags]]")
	}

	if _, err := os.Stat("node_modules/vite/bin/vite.js"); os.IsNotExist(err) {
		if runtime.GOOS == "windows" {
			run(".", "cmd.exe", "/d", "/c", "npm", "ci")
		} else {
			run(".", "npm", "ci")
		}
	}
	run(".", "node", "node_modules/vite/bin/vite.js", "build")
	out, err := filepath.Abs(dir)
	if err != nil {
		log.Fatal(err)
	}
	err = os.MkdirAll(out, 0755)
	if err != nil {
		log.Fatal(err)
	}

	suffix := ""
	ldflags := "-s -w"
	if runtime.GOOS == "windows" {
		suffix = ".exe"
		ldflags += " -H=windowsgui"
	}
	desktop := filepath.Join(out, "gektor-desktop"+suffix)
	core := filepath.Join(out, "gektor"+suffix)
	run("../gektor", "go", "build", "-trimpath", "-ldflags=-s -w", "-o", core, "./cmd/gektor")
	run(".", "go", "build", "-trimpath", "-tags", "production", "-ldflags", ldflags, "-o", desktop, "./cmd/desktop")
	fmt.Println(desktop)

	switch command {
	case "check":
		run(".", "node", "--test", "frontend/agent/proposal.test.js", "frontend/agent/events.test.js", "frontend/agent/memoryText.test.js")
		run(".", "go", "vet", "./...")
		run(".", "go", "test", "-count=1", "./...")
	case "start":
		run(".", desktop, os.Args[2:]...)
	}
}

func run(dir, name string, args ...string) {
	cmd := exec.Command(name, args...)
	cmd.Dir = dir
	cmd.Stdin = os.Stdin
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	err := cmd.Run()
	if err != nil {
		log.Fatalf("%s: %v", name, err)
	}
}
