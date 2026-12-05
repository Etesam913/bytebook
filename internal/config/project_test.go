package config

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/etesam913/bytebook/internal/util"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func projectSettingsFixture() ProjectSettingsJson {
	return ProjectSettingsJson{
		PinnedNotes: []string{"notes.md"},
		Appearance: AppearanceProjectSettingsJson{
			Theme:            "dark",
			AccentColor:      "rgb(1, 2, 3)",
			EditorFontSize:   DefaultEditorFontSize,
			EditorLineHeight: DefaultEditorLineHeight,
		},
		Code: CodeProjectSettingsJson{
			CodeBlockFontSize:        DefaultCodeBlockFontSize,
			CodeBlockDefaultLanguage: DefaultCodeBlockLanguage,
		},
	}
}

func writeProjectSettingsFixture(
	t *testing.T,
	projectPath string,
	settings ProjectSettingsJson,
) string {
	t.Helper()

	settingsPath := filepath.Join(projectPath, "settings", "settings.json")
	require.NoError(t, os.MkdirAll(filepath.Dir(settingsPath), 0o755))
	require.NoError(t, util.WriteJsonToPath(settingsPath, settings))
	return settingsPath
}

func readProjectSettingsFixture(
	t *testing.T,
	settingsPath string,
) ProjectSettingsJson {
	t.Helper()

	var settings ProjectSettingsJson
	require.NoError(t, util.ReadJsonFromPath(settingsPath, &settings))
	return settings
}

func writePinnedSettingsFixture(
	t *testing.T,
	projectPath string,
	pinnedNotes []string,
) (ProjectSettingsJson, string) {
	t.Helper()

	settings := projectSettingsFixture()
	settings.PinnedNotes = pinnedNotes
	return settings, writeProjectSettingsFixture(t, projectPath, settings)
}

func TestGetProjectSettings(t *testing.T) {
	t.Run("Creates default settings when the file is missing", func(t *testing.T) {
		projectPath := t.TempDir()

		settings, err := GetProjectSettings(projectPath)

		require.NoError(t, err)
		assert.Equal(t, "light", settings.Appearance.Theme)
		assert.Equal(t, DefaultAccentColor, settings.Appearance.AccentColor)
		assert.Equal(t, DefaultEditorFontSize, settings.Appearance.EditorFontSize)
		assert.Equal(t, DefaultEditorLineHeight, settings.Appearance.EditorLineHeight)
		assert.True(t, settings.Appearance.ShowEmptyLinePlaceholder)
		assert.False(t, settings.Appearance.ShowTableOfContentsByDefault)
		assert.True(t, settings.Appearance.ShowFloatingToolbar)
		assert.True(t, settings.Appearance.EditorSpellCheck)
		assert.True(t, settings.Appearance.EditorAutoCorrect)
		assert.True(t, settings.Appearance.ShowLastUpdated)
		assert.Equal(t, DefaultCodeBlockFontSize, settings.Code.CodeBlockFontSize)
		assert.Equal(t, DefaultCodeBlockLanguage, settings.Code.CodeBlockDefaultLanguage)
		assert.NotNil(t, settings.PinnedNotes)

		persisted := readProjectSettingsFixture(
			t,
			filepath.Join(projectPath, "settings", "settings.json"),
		)
		assert.Equal(t, settings, persisted)
	})

	t.Run("Uses defaults for non-positive numeric values", func(t *testing.T) {
		projectPath := t.TempDir()
		original := projectSettingsFixture()
		original.PinnedNotes = []string{}
		original.Appearance.EditorFontSize = 0
		original.Appearance.EditorLineHeight = 0
		original.Code.CodeBlockFontSize = 0
		settingsPath := writeProjectSettingsFixture(t, projectPath, original)

		settings, err := GetProjectSettings(projectPath)

		require.NoError(t, err)
		assert.Equal(t, DefaultEditorFontSize, settings.Appearance.EditorFontSize)
		assert.Equal(t, DefaultEditorLineHeight, settings.Appearance.EditorLineHeight)
		assert.Equal(t, DefaultCodeBlockFontSize, settings.Code.CodeBlockFontSize)
		assert.Equal(t, original, readProjectSettingsFixture(t, settingsPath))
	})

	t.Run("Clamps positive numeric values below their minima", func(t *testing.T) {
		projectPath := t.TempDir()
		original := projectSettingsFixture()
		original.PinnedNotes = []string{}
		original.Appearance.EditorFontSize = 1
		original.Appearance.EditorLineHeight = 0.5
		original.Code.CodeBlockFontSize = 1
		writeProjectSettingsFixture(t, projectPath, original)

		settings, err := GetProjectSettings(projectPath)

		require.NoError(t, err)
		assert.Equal(t, MinEditorFontSize, settings.Appearance.EditorFontSize)
		assert.Equal(t, MinEditorLineHeight, settings.Appearance.EditorLineHeight)
		assert.Equal(t, MinCodeBlockFontSize, settings.Code.CodeBlockFontSize)
	})

	t.Run("Clamps numeric values above their maxima", func(t *testing.T) {
		projectPath := t.TempDir()
		original := projectSettingsFixture()
		original.PinnedNotes = []string{}
		original.Appearance.EditorFontSize = MaxEditorFontSize + 1
		original.Appearance.EditorLineHeight = MaxEditorLineHeight + 1
		original.Code.CodeBlockFontSize = MaxCodeBlockFontSize + 1
		writeProjectSettingsFixture(t, projectPath, original)

		settings, err := GetProjectSettings(projectPath)

		require.NoError(t, err)
		assert.Equal(t, MaxEditorFontSize, settings.Appearance.EditorFontSize)
		assert.Equal(t, MaxEditorLineHeight, settings.Appearance.EditorLineHeight)
		assert.Equal(t, MaxCodeBlockFontSize, settings.Code.CodeBlockFontSize)
	})

	for _, test := range []struct {
		name     string
		contents string
	}{
		{name: "invalid JSON", contents: "{invalid"},
		{name: "invalid settings types", contents: `{"appearance":{"theme":"dark","editorFontSize":14.5}}`},
	} {
		t.Run("Backs up "+test.name+" and persists defaults", func(t *testing.T) {
			projectPath := t.TempDir()
			settingsPath := SettingsFile(projectPath)
			require.NoError(t, os.MkdirAll(filepath.Dir(settingsPath), 0o755))
			require.NoError(t, os.WriteFile(settingsPath, []byte(test.contents), 0o644))
			previousBackup := settingsPath + ".corrupt-previous"
			require.NoError(t, os.WriteFile(previousBackup, []byte("older backup"), 0o600))

			settings, err := GetProjectSettings(projectPath)

			require.NoError(t, err)
			assert.Equal(t, "light", settings.Appearance.Theme)
			assert.Equal(t, DefaultEditorFontSize, settings.Appearance.EditorFontSize)
			assert.Equal(t, settings, readProjectSettingsFixture(t, settingsPath))
			backups, err := filepath.Glob(settingsPath + ".corrupt-*")
			require.NoError(t, err)
			require.Len(t, backups, 2)
			for _, path := range backups {
				contents, err := os.ReadFile(path)
				require.NoError(t, err)
				if path == previousBackup {
					assert.Equal(t, "older backup", string(contents))
				} else {
					assert.Equal(t, test.contents, string(contents))
				}
			}
		})
	}

	t.Run("Returns read errors without replacing settings", func(t *testing.T) {
		projectPath := t.TempDir()
		settingsPath := SettingsFile(projectPath)
		require.NoError(t, os.MkdirAll(settingsPath, 0o755))

		_, err := GetProjectSettings(projectPath)

		assert.Error(t, err)
		assert.DirExists(t, settingsPath)
	})
}

func TestValidPinned(t *testing.T) {
	projectPath := t.TempDir()
	notesPath := filepath.Join(projectPath, "notes")
	require.NoError(t, os.MkdirAll(filepath.Join(notesPath, "docs"), 0o755))
	require.NoError(
		t,
		os.WriteFile(filepath.Join(notesPath, "guide.md"), []byte("# Guide"), 0o644),
	)

	settings := projectSettingsFixture()
	settings.PinnedNotes = []string{"docs", "missing.md", "guide.md"}

	pinned := validPinned(projectPath, settings.PinnedNotes)

	assert.Equal(t, []string{"docs", "guide.md"}, pinned)
}

func TestPinnedPathUpdates(t *testing.T) {
	t.Run("Renames a pinned folder and its descendants without matching prefix siblings", func(t *testing.T) {
		projectPath := t.TempDir()
		original, settingsPath := writePinnedSettingsFixture(t, projectPath, []string{
			"work", "work/today.md", "work/archive/old.md", "work-old/note.md", "other.md",
		})

		err := RenamePinnedPath(PinnedPathRename{ProjectPath: projectPath, OldPath: "work", NewPath: "projects"})

		require.NoError(t, err)

		expected := original
		expected.PinnedNotes = []string{
			"projects",
			"projects/today.md",
			"projects/archive/old.md",
			"work-old/note.md",
			"other.md",
		}
		assert.Equal(t, expected, readProjectSettingsFixture(t, settingsPath))
	})

	t.Run("Deletes a pinned folder and its descendants without matching prefix siblings", func(t *testing.T) {
		projectPath := t.TempDir()
		original, settingsPath := writePinnedSettingsFixture(t, projectPath, []string{
			"work", "work/today.md", "work/archive/old.md", "work-old/note.md", "other.md",
		})

		err := DeletePinnedPath(projectPath, "work")

		require.NoError(t, err)
		expected := original
		expected.PinnedNotes = []string{"work-old/note.md", "other.md"}
		assert.Equal(t, expected, readProjectSettingsFixture(t, settingsPath))
	})

	t.Run("Succeeds when the settings file is missing", func(t *testing.T) {
		projectPath := t.TempDir()
		settingsPath := filepath.Join(projectPath, "settings", "settings.json")

		err := RenamePinnedPath(PinnedPathRename{ProjectPath: projectPath, OldPath: "work", NewPath: "projects"})

		assert.NoError(t, err)
		assert.NoFileExists(t, settingsPath)
	})

	t.Run("Returns malformed settings without replacing them", func(t *testing.T) {
		projectPath := t.TempDir()
		settingsPath := filepath.Join(projectPath, "settings", "settings.json")
		require.NoError(t, os.MkdirAll(filepath.Dir(settingsPath), 0o755))
		invalidJSON := []byte("{invalid")
		require.NoError(t, os.WriteFile(settingsPath, invalidJSON, 0o644))

		err := DeletePinnedPath(projectPath, "notes.md")

		assert.Error(t, err)
		persisted, readErr := os.ReadFile(settingsPath)
		require.NoError(t, readErr)
		assert.Equal(t, invalidJSON, persisted)
	})
}

func TestLoadProjectSettings(t *testing.T) {
	t.Run("Leaves invalid JSON in place", func(t *testing.T) {
		projectPath := t.TempDir()
		settingsPath := SettingsFile(projectPath)
		require.NoError(t, os.MkdirAll(filepath.Dir(settingsPath), 0o755))
		invalidJSON := []byte("{invalid")
		require.NoError(t, os.WriteFile(settingsPath, invalidJSON, 0o644))

		_, err := LoadProjectSettings(projectPath)

		assert.Error(t, err)
		contents, err := os.ReadFile(settingsPath)
		require.NoError(t, err)
		assert.Equal(t, invalidJSON, contents)
	})

	t.Run("Does not create missing settings", func(t *testing.T) {
		projectPath := t.TempDir()

		_, err := LoadProjectSettings(projectPath)

		assert.ErrorIs(t, err, os.ErrNotExist)
		assert.NoDirExists(t, filepath.Join(projectPath, "settings"))
	})

	t.Run("Normalizes external edits without writing them back", func(t *testing.T) {
		projectPath := t.TempDir()
		original := projectSettingsFixture()
		original.Appearance.EditorFontSize = -1
		original.Appearance.EditorLineHeight = -1
		original.Appearance.AccentColor = " "
		original.Code.CodeBlockFontSize = -1
		original.Code.CodeBlockDefaultLanguage = "ruby"
		settingsPath := writeProjectSettingsFixture(t, projectPath, original)

		loaded, err := LoadProjectSettings(projectPath)

		require.NoError(t, err)
		assert.Equal(t, DefaultEditorFontSize, loaded.Appearance.EditorFontSize)
		assert.Equal(t, DefaultEditorLineHeight, loaded.Appearance.EditorLineHeight)
		assert.Equal(t, DefaultCodeBlockFontSize, loaded.Code.CodeBlockFontSize)
		assert.Equal(t, DefaultAccentColor, loaded.Appearance.AccentColor)
		assert.Equal(t, DefaultCodeBlockLanguage, loaded.Code.CodeBlockDefaultLanguage)
		assert.Empty(t, loaded.PinnedNotes)
		assert.Equal(t, original, readProjectSettingsFixture(t, settingsPath))
	})
}
