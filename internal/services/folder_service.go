package services

import (
	"fmt"
	"os"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/util"
)

type FolderService struct {
	ProjectPath string
}

func (f *FolderService) AddFolder(folderName string) config.BackendResponseWithoutData {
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

// Updates the folder name
func (f *FolderService) RenameFolder(oldFolderName string, newFolderName string) config.BackendResponseWithoutData {
	pathToOldFolder, err := config.NotesPath(f.ProjectPath, oldFolderName)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf("Invalid folder name: %s", oldFolderName),
		}
	}

	pathToNewFolder, err := config.NotesPath(f.ProjectPath, newFolderName)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf("Invalid folder name: %s", newFolderName),
		}
	}

	collides, err := util.DestinationCollides(pathToOldFolder, pathToNewFolder)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf("Source folder does not exist: %s", oldFolderName),
		}
	}

	if collides {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: fmt.Sprintf(
				"Folder name, \"%s\", already exists, please choose a different name",
				newFolderName,
			),
		}
	}

	err = os.Rename(pathToOldFolder, pathToNewFolder)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: "Failed to rename folder",
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}
