package services

import (
	"fmt"
	"log"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/notes"
	"github.com/etesam913/bytebook/internal/notes/trash"
	"github.com/etesam913/bytebook/internal/ui"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type NoteService struct {
	ProjectPath string
}

// OpenInNewWindow opens a project file or folder in a new Bytebook window.
// Returns whether the window was opened successfully.
func (n *NoteService) OpenInNewWindow(path string) config.BackendResponseWithoutData {
	target, err := config.NotesPath(n.ProjectPath, path)
	if err != nil {
		return config.BackendResponseWithoutData{Success: false, Message: "Invalid file or folder path"}
	}
	if _, err := os.Stat(target); err != nil {
		return config.BackendResponseWithoutData{Success: false, Message: "File or folder does not exist"}
	}

	app := application.Get()
	if app == nil {
		return config.BackendResponseWithoutData{Success: false, Message: "Application is not available"}
	}

	// URL.Path escapes filename characters such as # and ? without treating them as navigation syntax.
	route := (&url.URL{Path: "/notes/" + filepath.ToSlash(filepath.Clean(path))}).String()
	ui.CreateWindow(app, route)

	return config.BackendResponseWithoutData{Success: true}
}

// RenameFile renames a file or folder from oldFolderNotePath to newFolderNotePath.
// Both paths should be relative to the notes directory (e.g., "folder/note.ext" or "folder").
// Returns a BackendResponseWithData containing the new path or an error message.
func (n *NoteService) RenameFile(oldFolderNotePath string, newFolderNotePath string) config.BackendResponseWithData[string] {
	oldPath, err := config.NotesPath(n.ProjectPath, oldFolderNotePath)
	if err != nil {
		return config.BackendResponseWithData[string]{Success: false, Message: userFacingError(err, "Could not rename note"), Data: ""}
	}

	newPath, err := config.NotesPath(n.ProjectPath, newFolderNotePath)
	if err != nil {
		return config.BackendResponseWithData[string]{Success: false, Message: userFacingError(err, "Could not rename note"), Data: ""}
	}

	collides, err := util.DestinationCollides(oldPath, newPath)
	if err != nil {
		return config.BackendResponseWithData[string]{
			Success: false,
			Message: "Source file or folder does not exist",
			Data:    "",
		}
	}

	isDir := util.IsDirectory(oldPath)
	itemType := "file"
	if isDir {
		itemType = "folder"
	}
	if collides {
		return config.BackendResponseWithData[string]{
			Success: false,
			Message: fmt.Sprintf("A %s with that name already exists", itemType),
			Data:    "",
		}
	}

	// For files, ensure the destination directory exists
	// For folders, os.Rename will handle directory creation if needed
	if !isDir {
		newDir := filepath.Dir(newPath)

		if err := os.MkdirAll(newDir, os.ModePerm); err != nil {
			return config.BackendResponseWithData[string]{
				Success: false,
				Message: userFacingError(err, "Could not rename note"),
				Data:    "",
			}
		}
	}

	err = renameFileWithSidecar(oldPath, newPath, os.Rename)
	if err != nil {
		log.Printf("RenameFile: %v", err)
		return config.BackendResponseWithData[string]{
			Success: false,
			Message: fmt.Sprintf("Failed to rename %s", itemType),
			Data:    "",
		}
	}

	return config.BackendResponseWithData[string]{
		Success: true,
		Data:    newFolderNotePath,
	}
}

// GetNoteMarkdown reads a note's markdown content from a notes-relative path.
func (n *NoteService) GetNoteMarkdown(path string) config.BackendResponseWithData[string] {
	notePath, err := config.NotesPath(n.ProjectPath, path)
	if err != nil {
		return config.BackendResponseWithData[string]{Success: false, Message: userFacingError(err, "Could not read note")}
	}

	content, err := notes.ReadMarkdown(notePath)
	if err != nil {
		return config.BackendResponseWithData[string]{Success: false, Message: userFacingError(err, "Could not read note")}
	}

	return config.BackendResponseWithData[string]{Success: true, Data: string(content)}
}

type SetNoteMarkdownRequest struct {
	FolderName string `json:"folderName"`
	NoteTitle  string `json:"noteTitle"`
	Markdown   string `json:"markdown"`
}

// SetNoteMarkdown writes a note's markdown content.
func (n *NoteService) SetNoteMarkdown(request SetNoteMarkdownRequest) config.BackendResponseWithData[string] {
	noteName := fmt.Sprintf("%s.md", request.NoteTitle)
	notePath, err := config.NotesPath(n.ProjectPath, filepath.Join(request.FolderName, noteName))
	if err != nil {
		return config.BackendResponseWithData[string]{Success: false, Message: userFacingError(err, "Could not save note")}
	}

	content := []byte(request.Markdown)
	if err := notes.WriteMarkdown(notePath, content); err != nil {
		return config.BackendResponseWithData[string]{Success: false, Message: userFacingError(err, "Could not save note")}
	}

	return config.BackendResponseWithData[string]{Success: true, Data: notes.LargeMarkdownHash(content)}
}

// AddNoteToFolder creates a new empty note with the given noteName in the specified folder.
// Returns a BackendResponseWithoutData indicating success or failure.
func (n *NoteService) AddNoteToFolder(folderName string, noteName string) config.BackendResponseWithoutData {
	pathToNote, err := config.NotesPath(n.ProjectPath, filepath.Join(folderName, fmt.Sprintf("%s.md", noteName)))
	if err != nil {
		return config.BackendResponseWithoutData{Success: false, Message: userFacingError(err, "Could not create note")}
	}

	noteFolderPath := filepath.Dir(pathToNote)

	info, err := os.Stat(pathToNote)

	if err == nil && info.Mode().IsRegular() {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf(
				"Note name, \"%s\", already exists, please choose a different name",
				noteName,
			),
		}
	}

	// Create an empty markdown file at the location
	err = os.WriteFile(pathToNote, []byte(""), 0644)

	if err != nil {
		log.Printf("Error writing to %s: %v", noteFolderPath, err)
		return config.BackendResponseWithoutData{
			Success: false,
			Message: userFacingError(err, "Could not create note"),
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

// MoveToTrash moves the specified folders and notes to the trash directory.
// It returns restore metadata for app-level undo support.
func (n *NoteService) MoveToTrash(folderAndNotes []string) config.BackendResponseWithData[[]trash.TrashRestoreInfo] {
	restoreItems, err := trash.MoveNotesToTrash(n.ProjectPath, folderAndNotes)
	if err != nil {
		return config.BackendResponseWithData[[]trash.TrashRestoreInfo]{
			Success: false,
			Message: userFacingError(err, "Could not move items to trash"),
			Data:    restoreItems,
		}
	}
	return config.BackendResponseWithData[[]trash.TrashRestoreInfo]{
		Success: true,
		Data:    restoreItems,
	}
}

// RestoreFromTrash restores previously trashed notes and folders back to their original paths.
func (n *NoteService) RestoreFromTrash(restoreItems []trash.TrashRestoreInfo) config.BackendResponseWithoutData {
	err := trash.RestoreNotesFromTrash(n.ProjectPath, restoreItems)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: userFacingError(err, "Could not restore items from trash"),
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

// RevealFolderOrFileInFinder reveals the given folder or file in the Finder.
// The path is relative to the notes directory.
func (n *NoteService) RevealFolderOrFileInFinder(pathToFolderOrFile string) config.BackendResponseWithoutData {
	path, err := config.NotesPath(n.ProjectPath, pathToFolderOrFile)
	if err != nil {
		return config.BackendResponseWithoutData{Success: false, Message: userFacingError(err, "Could not reveal item in finder")}
	}

	err = exec.Command("open", "-R", path).Run()
	if err != nil {
		log.Printf("Could not reveal %s in finder: %v", path, err)

		fileInfo, statErr := os.Stat(path)
		if statErr != nil {
			return config.BackendResponseWithoutData{
				Success: false,
				Message: "Could not reveal item in finder",
			}
		}

		if fileInfo.IsDir() {
			return config.BackendResponseWithoutData{
				Success: false,
				Message: "Could not reveal folder in finder",
			}
		}

		return config.BackendResponseWithoutData{
			Success: false,
			Message: "Could not reveal file in finder",
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

// DoesNoteExist checks if a note exists at the given path relative to the project's notes directory.
// Returns true if the note exists, false otherwise.
func (n *NoteService) DoesNoteExist(path string) bool {
	if path == "" {
		return false
	}

	fullPath, err := config.NotesPath(n.ProjectPath, path)
	if err != nil {
		return false
	}

	doesExist, _ := util.FileOrFolderExists(fullPath)
	return doesExist
}
