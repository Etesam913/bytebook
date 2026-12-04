package services

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"

	"github.com/etesam913/bytebook/internal/notes/trash"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAddNoteToFolder(t *testing.T) {
	t.Parallel()

	t.Run("Creates an empty note in an existing folder", func(t *testing.T) {
		project := t.TempDir()
		require.NoError(t, os.MkdirAll(filepath.Join(project, "notes", "nested", "folder"), 0755))
		service := NoteService{ProjectPath: project}

		response := service.AddNoteToFolder("nested/folder", "New note")

		require.True(t, response.Success, response.Message)
		content, err := os.ReadFile(filepath.Join(project, "notes", "nested", "folder", "New note.md"))
		require.NoError(t, err)
		assert.Empty(t, content)
	})

	t.Run("Creates a note at the notes root", func(t *testing.T) {
		project := t.TempDir()
		require.NoError(t, os.Mkdir(filepath.Join(project, "notes"), 0755))
		service := NoteService{ProjectPath: project}

		response := service.AddNoteToFolder("", "root")

		assert.True(t, response.Success)
		assert.FileExists(t, filepath.Join(project, "notes", "root.md"))
	})

	t.Run("Preserves an existing note on collision", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "folder/note.md", "keep me")
		service := NoteService{ProjectPath: project}

		response := service.AddNoteToFolder("folder", "note")

		assert.False(t, response.Success)
		content, err := os.ReadFile(filepath.Join(project, "notes", "folder", "note.md"))
		require.NoError(t, err)
		assert.Equal(t, "keep me", string(content))
	})

	t.Run("Rejects a directory collision", func(t *testing.T) {
		project := t.TempDir()
		require.NoError(t, os.MkdirAll(filepath.Join(project, "notes", "note.md"), 0755))
		service := NoteService{ProjectPath: project}

		response := service.AddNoteToFolder("", "note")

		assert.False(t, response.Success)
		assert.DirExists(t, filepath.Join(project, "notes", "note.md"))
	})

	t.Run("Rejects a missing destination folder", func(t *testing.T) {
		project := t.TempDir()
		service := NoteService{ProjectPath: project}

		response := service.AddNoteToFolder("missing", "note")

		assert.False(t, response.Success)
		assert.NoFileExists(t, filepath.Join(project, "notes", "missing", "note.md"))
	})

	t.Run("Rejects paths escaping the notes root", func(t *testing.T) {
		project := t.TempDir()
		service := NoteService{ProjectPath: project}

		folderResponse := service.AddNoteToFolder("..", "outside")
		noteResponse := service.AddNoteToFolder("", "../outside")

		assert.False(t, folderResponse.Success)
		assert.False(t, noteResponse.Success)
		assert.NoFileExists(t, filepath.Join(project, "outside.md"))
	})
}

func TestGetNoteMarkdownUsesNotesRelativePaths(t *testing.T) {
	project := t.TempDir()
	writeTestNote(t, project, "notes/note.md", "nested")
	require.NoError(t, os.WriteFile(filepath.Join(project, "outside.md"), []byte("outside"), 0644))
	service := NoteService{ProjectPath: project}

	result := service.GetNoteMarkdown("notes/note.md")
	escaped := service.GetNoteMarkdown("../outside.md")
	revealEscaped := service.RevealFolderOrFileInFinder("../outside.md")

	assert.True(t, result.Success)
	assert.Equal(t, "nested", result.Data)
	assert.False(t, escaped.Success)
	assert.False(t, revealEscaped.Success)
}

func TestDoesNoteExist(t *testing.T) {
	t.Parallel()

	project := t.TempDir()
	writeTestNote(t, project, "folder/note.md", "note")
	require.NoError(t, os.WriteFile(filepath.Join(project, "outside.md"), []byte("outside"), 0644))
	service := NoteService{ProjectPath: project}

	t.Run("Finds an existing note", func(t *testing.T) {
		exists := service.DoesNoteExist("folder/note.md")

		assert.True(t, exists)
	})

	t.Run("Returns false for a missing note", func(t *testing.T) {
		exists := service.DoesNoteExist("folder/missing.md")

		assert.False(t, exists)
	})

	t.Run("Returns false for an empty path", func(t *testing.T) {
		exists := service.DoesNoteExist("")

		assert.False(t, exists)
	})

	t.Run("Rejects parent traversal", func(t *testing.T) {
		parentExists := service.DoesNoteExist("..")
		outsideExists := service.DoesNoteExist("../outside.md")

		assert.False(t, parentExists)
		assert.False(t, outsideExists)
	})
}

func TestMoveToTrashPreservesSuccessfulItemsOnPartialFailure(t *testing.T) {
	project := t.TempDir()
	notesPath := filepath.Join(project, "notes")
	require.NoError(t, os.MkdirAll(notesPath, 0755))
	t.Setenv("BYTEBOOK_TRASH_DIR", filepath.Join(t.TempDir(), "trash"))
	t.Setenv("XDG_DATA_HOME", t.TempDir())
	attachmentPath := filepath.Join(notesPath, "report.pdf")
	sidecarPath := filepath.Join(notesPath, ".report.pdf.json")
	require.NoError(t, os.WriteFile(attachmentPath, []byte("attachment"), 0644))
	require.NoError(t, os.WriteFile(sidecarPath, []byte(`{"tags":["report"]}`), 0644))
	service := NoteService{ProjectPath: project}

	response := service.MoveToTrash([]string{"missing.md", "report.pdf", "also-missing.md"})

	assert.False(t, response.Success)
	assert.Equal(t, "Could not move items to trash: also-missing.md, missing.md", response.Message)
	require.Len(t, response.Data, 1)
	assert.Equal(t, attachmentPath, response.Data[0].OriginalPath)
	assert.FileExists(t, response.Data[0].TrashedPath)
	require.Len(t, response.Data[0].RelatedItems, 1)
	assert.Equal(t, sidecarPath, response.Data[0].RelatedItems[0].OriginalPath)
	assert.FileExists(t, response.Data[0].RelatedItems[0].TrashedPath)
	assert.NoFileExists(t, attachmentPath)
	assert.NoFileExists(t, sidecarPath)

	if runtime.GOOS == "darwin" {
		restored := service.RestoreFromTrash(response.Data)
		require.True(t, restored.Success, restored.Message)
		content, err := os.ReadFile(sidecarPath)
		require.NoError(t, err)
		assert.Equal(t, `{"tags":["report"]}`, string(content))
		assert.FileExists(t, attachmentPath)
	}
}

func TestRestoreFromTrashConflictMessage(t *testing.T) {
	t.Parallel()

	if runtime.GOOS != "darwin" {
		t.Skip("Trash restore is only supported on macOS")
	}
	project := t.TempDir()
	destination := filepath.Join(project, "notes", "note.md")
	trashed := filepath.Join(t.TempDir(), "note.md")
	require.NoError(t, os.MkdirAll(filepath.Dir(destination), 0755))
	require.NoError(t, os.WriteFile(destination, []byte("keep"), 0644))
	require.NoError(t, os.WriteFile(trashed, []byte("old"), 0644))
	service := NoteService{ProjectPath: project}

	response := service.RestoreFromTrash([]trash.TrashRestoreInfo{{OriginalPath: destination, TrashedPath: trashed}})

	assert.False(t, response.Success)
	assert.Equal(t, "an item already exists at the restore destination", response.Message)
	content, err := os.ReadFile(destination)
	require.NoError(t, err)
	assert.Equal(t, "keep", string(content))
	assert.FileExists(t, trashed)
}

func TestRenameFile(t *testing.T) {
	t.Parallel()

	t.Run("Moves nested folder contents", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "old/nested/note.md", "keep me")
		service := NoteService{ProjectPath: project}

		response := service.RenameFile("old", "new")

		require.True(t, response.Success, response.Message)
		assert.Equal(t, "new", response.Data)
		assert.NoDirExists(t, filepath.Join(project, "notes", "old"))
		content, err := os.ReadFile(filepath.Join(project, "notes", "new", "nested", "note.md"))
		require.NoError(t, err)
		assert.Equal(t, "keep me", string(content))
	})

	t.Run("Rejects an existing destination", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "source/note.md", "keep me")
		require.NoError(t, os.Mkdir(filepath.Join(project, "notes", "target"), 0755))
		service := NoteService{ProjectPath: project}

		response := service.RenameFile("source", "target")

		assert.False(t, response.Success)
		assert.Equal(t, "A folder with that name already exists", response.Message)
		assert.FileExists(t, filepath.Join(project, "notes", "source", "note.md"))
		entries, err := os.ReadDir(filepath.Join(project, "notes", "target"))
		require.NoError(t, err)
		assert.Empty(t, entries)
	})

	t.Run("Rejects parent traversal in either path", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "source/note.md", "keep me")
		require.NoError(t, os.Mkdir(filepath.Join(project, "outside"), 0755))
		service := NoteService{ProjectPath: project}

		parentSourceResponse := service.RenameFile("..", "renamed")
		escapeSourceResponse := service.RenameFile("../outside", "renamed")
		parentTargetResponse := service.RenameFile("source", "..")
		escapeTargetResponse := service.RenameFile("source", "../escaped")

		assert.False(t, parentSourceResponse.Success)
		assert.False(t, escapeSourceResponse.Success)
		assert.False(t, parentTargetResponse.Success)
		assert.False(t, escapeTargetResponse.Success)
		assert.DirExists(t, filepath.Join(project, "outside"))
		assert.NoDirExists(t, filepath.Join(project, "escaped"))
		assert.NoDirExists(t, filepath.Join(project, "notes", "renamed"))
		assert.FileExists(t, filepath.Join(project, "notes", "source", "note.md"))
	})

	t.Run("Rejects moving a folder into its own subfolder", func(t *testing.T) {
		project := t.TempDir()
		writeTestNote(t, project, "source/child/note.md", "keep me")
		service := NoteService{ProjectPath: project}

		response := service.RenameFile("source", "source/child/moved")

		assert.False(t, response.Success)
		assert.Equal(t, "Failed to rename folder", response.Message)
		assert.FileExists(t, filepath.Join(project, "notes", "source", "child", "note.md"))
		assert.NoDirExists(t, filepath.Join(project, "notes", "source", "child", "moved"))
	})

	t.Run("Rejects a missing source", func(t *testing.T) {
		service := NoteService{ProjectPath: t.TempDir()}

		response := service.RenameFile("missing", "new")

		assert.False(t, response.Success)
	})
}
