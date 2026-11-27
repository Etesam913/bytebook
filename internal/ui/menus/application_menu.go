package menus

import (
	"log"
	"runtime"

	"github.com/etesam913/bytebook/internal/ui"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
)

// CreateApplicationMenus builds the application menu bar with its hotkeys.
func CreateApplicationMenus() {
	app := application.Get()
	if app == nil {
		log.Fatalf("CreateApplicationMenus: could not get application")
		return
	}

	// Built by hand instead of DefaultApplicationMenu, which has no way to
	// insert items, so each menu's order matches macOS conventions.
	isMac := runtime.GOOS == "darwin"
	menu := application.NewMenu()

	if isMac {
		configureAppMenu(app, menu.AddSubmenu(app.Config().Name))
	}

	configureFileMenu(app, menu.AddSubmenu("File"), isMac)
	configureNoteMenu(app, menu.AddSubmenu("Note"))

	menu.AddRole(application.EditMenu)
	configureEditMenu(app, menu.FindByLabel("Edit"))
	configureViewMenu(app, menu.AddSubmenu("View"))

	menu.AddRole(application.WindowMenu)
	app.Menu.SetApplicationMenu(menu)
}

// configureAppMenu mirrors the default macOS app menu with Settings placed below About.
func configureAppMenu(app *application.App, sub *application.Menu) {
	sub.AddRole(application.About)
	sub.AddSeparator()
	addSettingsItem(app, sub)
	sub.AddSeparator()
	sub.AddRole(application.ServicesMenu)
	sub.AddSeparator()
	sub.AddRole(application.Hide)
	sub.AddRole(application.HideOthers)
	sub.AddRole(application.UnHide)
	sub.AddSeparator()
	sub.AddRole(application.Quit)
}

// addSettingsItem adds the "Settings" item, which opens the settings dialog in the focused window.
func addSettingsItem(app *application.App, sub *application.Menu) {
	settings := sub.Add("Settings")
	settings.SetAccelerator("cmdorctrl+,")
	settings.OnClick(emitToCurrentWindow(app, util.EventSettingsOpen))
}

// configureFileMenu adds the create and window items, ending with the platform's close or quit item.
func configureFileMenu(app *application.App, sub *application.Menu, isMac bool) {
	createNote := sub.Add("New Note")
	createNote.SetAccelerator("cmdorctrl+n")
	createNote.OnClick(emitToCurrentWindow(app, util.EventFileTreeCreateNote))

	createFolder := sub.Add("New Folder")
	createFolder.SetAccelerator("alt+cmdorctrl+n")
	createFolder.OnClick(emitToCurrentWindow(app, util.EventFileTreeCreateFolder))

	newWin := sub.Add("New Window")
	newWin.SetAccelerator("shift+cmdorctrl+n")
	newWin.OnClick(func(ctx *application.Context) {
		ui.CreateWindow(app, "/")
	})

	sub.AddSeparator()
	if isMac {
		sub.AddRole(application.CloseWindow)
		return
	}
	// Other platforms have no app menu, so Settings and Quit live here.
	addSettingsItem(app, sub)
	sub.AddSeparator()
	sub.AddRole(application.Quit)
}

// configureNoteMenu adds actions that apply to the open note or folder.
func configureNoteMenu(app *application.App, sub *application.Menu) {
	openInNewWindow := sub.Add("Open in New Window")
	openInNewWindow.SetAccelerator("alt+cmdorctrl+o")
	openInNewWindow.OnClick(emitToCurrentWindow(app, util.EventNoteOpenInNewWindow))

	reveal := sub.Add("Reveal in Finder")
	reveal.SetAccelerator("alt+cmdorctrl+r")
	reveal.OnClick(emitToCurrentWindow(app, util.EventNoteRevealInFinder))

	sub.AddSeparator()

	togglePin := sub.Add("Toggle Pin")
	togglePin.SetAccelerator("alt+cmdorctrl+p")
	togglePin.OnClick(emitToCurrentWindow(app, util.EventNoteTogglePin))

	editTags := sub.Add("Edit Tags…")
	editTags.SetAccelerator("shift+cmdorctrl+t")
	editTags.OnClick(emitToCurrentWindow(app, util.EventNoteEditTags))

	sub.AddSeparator()

	// No accelerator: cmd+backspace must keep deleting text in the editor.
	moveToTrash := sub.Add("Move to Trash")
	moveToTrash.OnClick(emitToCurrentWindow(app, util.EventNoteMoveToTrash))
}

// configureEditMenu appends the find items to the default Edit menu.
func configureEditMenu(app *application.App, item *application.MenuItem) {
	if item == nil || !item.IsSubmenu() {
		return
	}
	sub := item.GetSubmenu()
	sub.AddSeparator()

	findInNote := sub.Add("Find in Note…")
	findInNote.SetAccelerator("cmdorctrl+f")
	findInNote.OnClick(emitToCurrentWindow(app, util.EventSearchNote))

	searchAllNotes := sub.Add("Search All Notes…")
	searchAllNotes.SetAccelerator("shift+cmdorctrl+f")
	searchAllNotes.OnClick(emitToCurrentWindow(app, util.EventFileTreeFilterFocus))
}

// configureViewMenu adds the palette, sidebar, navigation, zoom, and full screen items in separated groups.
func configureViewMenu(app *application.App, sub *application.Menu) {
	quickOpen := sub.Add("Quick Open…")
	quickOpen.SetAccelerator("cmdorctrl+p")
	quickOpen.OnClick(emitToCurrentWindow(app, util.EventQuickOpen))

	commands := sub.Add("Command Palette…")
	commands.SetAccelerator("shift+cmdorctrl+p")
	commands.OnClick(emitToCurrentWindow(app, util.EventCommandPaletteOpen))

	sub.AddSeparator()

	toggleSidebar := sub.Add("Toggle Sidebar")
	toggleSidebar.SetAccelerator("cmdorctrl+s")
	toggleSidebar.OnClick(emitToCurrentWindow(app, util.EventToggleSidebar))

	sub.AddSeparator()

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

	sub.AddSeparator()

	// Zoom drives the frontend UI scale instead of native magnification.
	actualSize := sub.Add("Actual Size")
	actualSize.SetAccelerator("cmdorctrl+0")
	actualSize.OnClick(func(ctx *application.Context) {
		app.Event.Emit(util.EventZoomReset)
	})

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

	sub.AddSeparator()
	sub.AddRole(application.ToggleFullscreen)

	if fullscreen := sub.FindByLabel("Toggle Full Screen"); fullscreen != nil {
		fullscreen.RemoveAccelerator()
		fullscreen.SetAccelerator("ctrl+cmd+f")
	}

	addDevToolsItem(sub)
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
