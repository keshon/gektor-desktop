package main

import (
	"embed"
	"log"
	"os"
	"path/filepath"
	"runtime"

	"github.com/keshon/gektor-desktop/internal/desktop"
	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:ui
var assets embed.FS

func main() {
	exe, err := os.Executable()
	if err != nil {
		log.Fatal(err)
	}
	binary := "gektor"
	if runtime.GOOS == "windows" {
		binary += ".exe"
	}
	args := os.Args[1:]
	route := "agent"
	if len(args) > 0 && (args[0] == "agent" || args[0] == "workflows") {
		route = args[0]
		args = args[1:]
	}
	agent, err := desktop.New(filepath.Join(filepath.Dir(exe), binary), args)
	if err != nil {
		log.Fatal(err)
	}

	app := application.New(application.Options{
		Name:     "GEKTOR Desktop",
		Services: []application.Service{application.NewService(agent)},
		Assets:   application.AssetOptions{Handler: application.BundledAssetFileServer(assets)},
		Mac:      application.MacOptions{ApplicationShouldTerminateAfterLastWindowClosed: true},
	})
	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     "GEKTOR Desktop",
		URL:       "/#" + route,
		Width:     1320,
		Height:    900,
		MinWidth:  800,
		MinHeight: 580,
	})
	err = app.Run()
	if err != nil {
		log.Fatal(err)
	}
}
