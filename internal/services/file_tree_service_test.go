package services

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAddFolder(t *testing.T) {
	t.Parallel()

	t.Run("Creates nested folders", func(t *testing.T) {
		project := t.TempDir()
		service := FileTreeService{ProjectPath: project}

		response := service.AddFolder("parent/child")

		assert.True(t, response.Success, response.Message)
		assert.DirExists(t, filepath.Join(project, "notes", "parent", "child"))
	})

	t.Run("Rejects an existing folder without changing its contents", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "folder/note.md", "keep me")
		service := FileTreeService{ProjectPath: project}

		response := service.AddFolder("folder")

		assert.False(t, response.Success)
		assert.NotEmpty(t, response.Message)
		content, err := os.ReadFile(filepath.Join(project, "notes", "folder", "note.md"))
		require.NoError(t, err)
		assert.Equal(t, "keep me", string(content))
	})

	t.Run("Rejects a file collision", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "occupied", "keep me")
		service := FileTreeService{ProjectPath: project}

		response := service.AddFolder("occupied")

		assert.False(t, response.Success)
		content, err := os.ReadFile(filepath.Join(project, "notes", "occupied"))
		require.NoError(t, err)
		assert.Equal(t, "keep me", string(content))
	})

	t.Run("Rejects parent traversal", func(t *testing.T) {
		project := t.TempDir()
		service := FileTreeService{ProjectPath: project}

		parentResponse := service.AddFolder("..")
		escapeResponse := service.AddFolder("../outside")

		assert.False(t, parentResponse.Success)
		assert.False(t, escapeResponse.Success)
		assert.NoDirExists(t, filepath.Join(project, "outside"))
	})
}
