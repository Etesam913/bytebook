package services

import (
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/notes"
	"github.com/etesam913/bytebook/internal/util"
)

type FileTreeService struct {
	ProjectPath string
}

// GetAllPaths returns every file and folder path under the notes directory,
// sorted, with directories marked by a trailing slash.
func (f *FileTreeService) GetAllPaths() config.BackendResponseWithData[[]string] {
	paths, err := notes.GetAllPaths(f.ProjectPath)
	if err != nil {
		log.Printf("GetAllPaths: %v", err)
		return config.BackendResponseWithData[[]string]{
			Success: false,
			// The raw error carries the user's absolute home path.
			Message: "Failed to read the notes directory",
			Data:    []string{},
		}
	}

	return config.BackendResponseWithData[[]string]{
		Success: true,
		Data:    paths,
	}
}

// AddFolder creates a new folder at the given notes-relative path.
// Returns a BackendResponseWithoutData indicating success or failure.
func (f *FileTreeService) AddFolder(folderName string) config.BackendResponseWithoutData {
	pathToFolder, err := config.NotesPath(f.ProjectPath, folderName)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf("Invalid folder name: %s", folderName),
		}
	}

	info, err := os.Stat(pathToFolder)
	if err == nil {
		if info.IsDir() {
			return config.BackendResponseWithoutData{
				Success: false,
				Message: fmt.Sprintf(
					"Folder name, \"%s\", already exists, please choose a different name",
					folderName,
				),
			}
		}
	}

	// Ensure the directory exists
	if err := os.MkdirAll(pathToFolder, os.ModePerm); err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: "Failed to create folder",
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

// MoveItemsToFolder moves one or more items to a new folder within the notes directory.
// It takes a slice of item paths relative to the notes directory and the name of the destination folder.
// If any items fail to move, their names will be included in an error message.
// Returns a BackendResponseWithoutData indicating success or failure of the operation.
func (f *FileTreeService) MoveItemsToFolder(itemPaths []string, newFolder string) config.BackendResponseWithoutData {
	// A selection can legitimately contain both an ancestor and one of its
	// descendants (e.g. shift-click across an expanded subtree). Moving the
	// ancestor also moves its children atomically, so a follow-up move on the
	// descendant would fail because the source path is gone. Collapse the list
	// to just the top-most entries so we only issue one rename per subtree.
	normalizedItemPaths := util.DedupeDescendantPaths(itemPaths)

	failedItemNames := []string{}

	for _, pathToItem := range normalizedItemPaths {
		fullPathToItem, err := config.NotesPath(f.ProjectPath, pathToItem)
		if err != nil {
			failedItemNames = append(failedItemNames, pathToItem)
			continue
		}

		fullPathWithNewFolder, err := config.NotesPath(f.ProjectPath, filepath.Join(newFolder, filepath.Base(pathToItem)))
		if err != nil {
			failedItemNames = append(failedItemNames, pathToItem)
			continue
		}
		err = moveFileWithSidecar(fullPathToItem, fullPathWithNewFolder)

		if err != nil {
			log.Printf("MoveItemsToFolder: %v", err)
			failedItemNames = append(failedItemNames, pathToItem)
		}
	}

	if len(failedItemNames) > 0 {
		// Name at most three items so the message stays readable.
		failedNames := strings.Join(failedItemNames[:min(len(failedItemNames), 3)], ", ")
		if len(failedItemNames) > 3 {
			failedNames += ", etc..."
		}

		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf("Failed to move %s into %s", failedNames, newFolder),
		}
	}

	return config.BackendResponseWithoutData{Success: true}
}
