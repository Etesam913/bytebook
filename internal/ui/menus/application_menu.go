package menus

import (
	"log"
	"runtime"

	"github.com/etesam913/bytebook/internal/ui"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
)

// CreateApplicationMenus initializes the application menu with hotkeys
func CreateApplicationMenus() {
	app := application.Get()
	if app == nil {
		log.Fatalf("CreateApplicationMenus: could not get application")
		return
	}
	menu := application.DefaultApplicationMenu()

	configureSettingsMenu(app, menu)
	configureFileMenu(app, menu)
	configureToggleFullscreen(menu)
	configureViewMenu(app, menu)
	app.Menu.SetApplicationMenu(menu)
}

// emitToCurrentWindow returns a click handler that emits event to the focused window.
func emitToCurrentWindow(app *application.App, event string) func(*application.Context) {
	return func(*application.Context) {
		if win := app.Window.Current(); win != nil {
			win.EmitEvent(event)
			return
		}
		log.Printf("Current window could not be found: %s event could not be emitted", event)
	}
}

// removeByLabel removes the menu items with the given labels, skipping any that are absent.
func removeByLabel(menu *application.Menu, labels ...string) {
	for _, label := range labels {
		if item := menu.FindByLabel(label); item != nil {
			menu.RemoveMenuItem(item)
		}
	}
}

// configureSettingsMenu sets up the "Settings" submenu item and its accelerator and click handler.
func configureSettingsMenu(app *application.App, menu *application.Menu) {
	item := menu.ItemAt(0)
	if !item.IsSubmenu() {
		return
	}
	sub := item.GetSubmenu()

	settings := sub.Add("Settings")
	settings.SetAccelerator("cmdorctrl+,")
	settings.OnClick(emitToCurrentWindow(app, util.EventSettingsOpen))
}

// configureFileMenu sets up the create and "New Window" submenu items with their accelerators and click handlers.
func configureFileMenu(app *application.App, menu *application.Menu) {
	item := menu.ItemAt(1)
	if !item.IsSubmenu() {
		return
	}
	sub := item.GetSubmenu()
	createNote := sub.Add("Create Note")
	createNote.SetAccelerator("cmdorctrl+n")
	createNote.OnClick(emitToCurrentWindow(app, util.EventFileTreeCreateNote))

	createFolder := sub.Add("Create Folder")
	createFolder.SetAccelerator("alt+cmdorctrl+n")
	createFolder.OnClick(emitToCurrentWindow(app, util.EventFileTreeCreateFolder))

	newWin := sub.Add("New Window")
	newWin.SetAccelerator("shift+cmdorctrl+n")
	newWin.OnClick(func(ctx *application.Context) {
		ui.CreateWindow(app, "/")
	})
}

// configureToggleFullscreen updates the accelerator for the "Toggle Full Screen" menu item.
func configureToggleFullscreen(menu *application.Menu) {
	item := menu.FindByLabel("Toggle Full Screen")
	if item == nil {
		return
	}
	item.RemoveAccelerator()
	item.SetAccelerator("ctrl+cmd+f")
}

// configureViewMenu sets up the "Search Through Notes" submenu item and its accelerator and click handler.
func configureViewMenu(app *application.App, menu *application.Menu) {
	item := menu.ItemAt(3)
	if !item.IsSubmenu() {
		return
	}
	sub := item.GetSubmenu()
	quickOpen := sub.Add("Quick Open…")
	quickOpen.SetAccelerator("cmdorctrl+p")
	quickOpen.OnClick(emitToCurrentWindow(app, util.EventQuickOpen))

	commands := sub.Add("Command Palette…")
	commands.SetAccelerator("shift+cmdorctrl+p")
	commands.OnClick(emitToCurrentWindow(app, util.EventCommandPaletteOpen))

	toggleSidebar := sub.Add("Toggle Sidebar")
	toggleSidebar.SetAccelerator("cmdorctrl+s")
	toggleSidebar.OnClick(emitToCurrentWindow(app, util.EventToggleSidebar))

	focusFileFilter := sub.Add("Focus File Filter")
	focusFileFilter.SetAccelerator("shift+cmdorctrl+f")
	focusFileFilter.OnClick(emitToCurrentWindow(app, util.EventFileTreeFilterFocus))

	searchNote := sub.Add("Search in Note")
	searchNote.SetAccelerator("cmdorctrl+f")
	searchNote.OnClick(emitToCurrentWindow(app, util.EventSearchNote))

	removeByLabel(sub, "Reload", "Force Reload")

	backAccelerator, forwardAccelerator := "alt+left", "alt+right"
	if runtime.GOOS == "darwin" {
		backAccelerator, forwardAccelerator = "cmd+[", "cmd+]"
	}

	goBack := sub.Add("Go Back")
	goBack.SetAccelerator(backAccelerator)
	goBack.OnClick(emitToCurrentWindow(app, util.EventNavigateBack))

	goForward := sub.Add("Go Forward")
	goForward.SetAccelerator(forwardAccelerator)
	goForward.OnClick(emitToCurrentWindow(app, util.EventNavigateForward))

	// Replace the default zoom items so zoom is handled by the frontend UI scale instead of native magnification.
	removeByLabel(sub, "Zoom In", "Zoom Out", "Actual Size")

	actualSize := sub.Add("Actual Size")
	actualSize.SetAccelerator("cmdorctrl+0")
	actualSize.OnClick(func(ctx *application.Context) {
		app.Event.Emit(util.EventZoomReset)
	})

	// Adds custom zoom items that drive the frontend UI scale.
	zoomIn := sub.Add("Zoom In")
	zoomIn.SetAccelerator("cmdorctrl+plus")
	zoomIn.OnClick(func(ctx *application.Context) {
		app.Event.Emit(util.EventZoomIn)
	})

	zoomOut := sub.Add("Zoom Out")
	zoomOut.SetAccelerator("cmdorctrl+-")
	zoomOut.OnClick(func(ctx *application.Context) {
		app.Event.Emit(util.EventZoomOut)
	})
}
