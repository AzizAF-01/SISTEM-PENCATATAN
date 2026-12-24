package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"

	"sistem-pencatatan/internal/db"
)

// AppVersion is injected at build time via -ldflags "-X main.AppVersion=vX.Y.Z".
var AppVersion = "v0.3.0"

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	store, err := db.Open(db.DefaultDBPath())
	if err != nil {
		log.Fatalf("gagal inisialisasi database lokal: %v", err)
	}

	app := NewApp(store)

	err = wails.Run(&options.App{
		Title:     "Sistem Pencatatan & Penjadwalan Akademik",
		Width:     1366,
		Height:    820,
		MinWidth:  1120,
		MinHeight: 700,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 247, G: 246, B: 242, A: 1},
		OnStartup:        app.startup,
		OnShutdown:       app.shutdown,
		Bind: []interface{}{
			app,
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}
