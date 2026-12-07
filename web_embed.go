package mintrail

import (
	"embed"
	"io/fs"
)

//go:embed all:web/dist
var webDistFS embed.FS

// WebDistFS returns the embedded frontend build directory (web/dist).
func WebDistFS() (fs.FS, error) {
	return fs.Sub(webDistFS, "web/dist")
}
