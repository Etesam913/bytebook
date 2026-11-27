//go:build production && !devtools

package menus

import "github.com/wailsapp/wails/v3/pkg/application"

// addDevToolsItem is a no-op in production builds.
func addDevToolsItem(*application.Menu) {}
