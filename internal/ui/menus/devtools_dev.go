//go:build !production || devtools

package menus

import "github.com/wailsapp/wails/v3/pkg/application"

// addDevToolsItem adds "Open Developer Tools", matching the build tags Wails uses for its default View menu.
func addDevToolsItem(sub *application.Menu) {
	sub.AddSeparator()
	sub.AddRole(application.OpenDevTools)
}
