# Desktop

main.go embeds the Vite output in ui/ and registers the Agent binding with
Wails. Use build.cmd before running Go tools on a clean checkout. The host
finds GEKTOR next to its own executable regardless of the working directory.
