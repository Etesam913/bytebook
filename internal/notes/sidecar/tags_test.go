package sidecar

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSanitizeTags(t *testing.T) {
	tests := []struct {
		name     string
		input    []string
		expected []string
	}{
		{
			name:     "empty slice",
			input:    []string{},
			expected: []string{},
		},
		{
			name:     "trims whitespace",
			input:    []string{"  tag1  ", "tag2", "  tag3"},
			expected: []string{"tag1", "tag2", "tag3"},
		},
		{
			name:     "removes empty tags",
			input:    []string{"tag1", "", "   ", "tag2"},
			expected: []string{"tag1", "tag2"},
		},
		{
			name:     "removes duplicates",
			input:    []string{"tag1", "tag2", "tag1", "tag2"},
			expected: []string{"tag1", "tag2"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := sanitizeTags(tt.input)
			assert.Equal(t, tt.expected, result)
		})
	}
}

func TestReadTags(t *testing.T) {
	t.Run("returns empty slice when sidecar does not exist", func(t *testing.T) {
		projectPath := setupTestDir(t)
		tags, err := ReadTags(projectPath, "testfolder", "missing.jpg")
		require.NoError(t, err)
		assert.Empty(t, tags)
	})

	t.Run("reads existing sidecar", func(t *testing.T) {
		projectPath := setupTestDir(t)
		sidecarPath := filepath.Join(projectPath, "notes", "testfolder", ".photo.jpg.json")
		require.NoError(t, os.WriteFile(sidecarPath, []byte(`{"tags":["tag1","tag2"]}`), 0644))

		tags, err := ReadTags(projectPath, "testfolder", "photo.jpg")
		require.NoError(t, err)
		assert.Equal(t, []string{"tag1", "tag2"}, tags)
	})

	t.Run("returns error for invalid json", func(t *testing.T) {
		projectPath := setupTestDir(t)
		sidecarPath := filepath.Join(projectPath, "notes", "testfolder", ".photo.jpg.json")
		require.NoError(t, os.WriteFile(sidecarPath, []byte(`invalid json`), 0644))

		_, err := ReadTags(projectPath, "testfolder", "photo.jpg")
		assert.Error(t, err)
	})
}

func TestWriteTags(t *testing.T) {
	t.Run("creates sidecar with tags", func(t *testing.T) {
		projectPath := setupTestDir(t)
		err := WriteTags(projectPath, "testfolder", "photo.jpg", []string{"tag1", "tag2"})
		require.NoError(t, err)

		tags, err := ReadTags(projectPath, "testfolder", "photo.jpg")
		require.NoError(t, err)
		assert.Equal(t, []string{"tag1", "tag2"}, tags)
	})

	t.Run("sanitizes tags before writing", func(t *testing.T) {
		projectPath := setupTestDir(t)
		err := WriteTags(projectPath, "testfolder", "photo.jpg", []string{"  tag1  ", "", "tag1"})
		require.NoError(t, err)

		tags, err := ReadTags(projectPath, "testfolder", "photo.jpg")
		require.NoError(t, err)
		assert.Equal(t, []string{"tag1"}, tags)
	})

}

func TestGetTags(t *testing.T) {
	t.Run("returns tags when sidecar exists", func(t *testing.T) {
		projectPath := setupTestDir(t)
		err := WriteTags(projectPath, "testfolder", "photo.jpg", []string{"tag1"})
		require.NoError(t, err)

		tags, err := GetTags(projectPath, "testfolder/photo.jpg")
		require.NoError(t, err)
		assert.Equal(t, []string{"tag1"}, tags)
	})

	t.Run("returns empty slice when sidecar missing", func(t *testing.T) {
		projectPath := setupTestDir(t)
		tags, err := GetTags(projectPath, "testfolder/missing.jpg")
		require.NoError(t, err)
		assert.Empty(t, tags)
	})
}

func TestUpdateTags(t *testing.T) {
	t.Run("edits tags and preserves other metadata", func(t *testing.T) {
		projectPath := setupTestDir(t)
		filePath := filepath.Join(projectPath, "notes", "testfolder", "photo.jpg")
		path := PathFor(filePath)
		require.NoError(t, os.WriteFile(path, []byte(`{"tags":[" first ", "remove"],"other":{"value":"keep"}}`), 0644))

		tags, err := UpdateTags(filePath, func(existing []string) []string {
			assert.Equal(t, []string{"first", "remove"}, existing)
			return []string{existing[0], "next"}
		})

		require.NoError(t, err)
		assert.Equal(t, []string{"first", "next"}, tags)
		data, err := os.ReadFile(path)
		require.NoError(t, err)
		assert.JSONEq(t, `{"tags":["first","next"],"other":{"value":"keep"}}`, string(data))
	})

	t.Run("leaves malformed tags untouched", func(t *testing.T) {
		projectPath := setupTestDir(t)
		filePath := filepath.Join(projectPath, "notes", "testfolder", "photo.jpg")
		path := PathFor(filePath)
		original := `{"tags":true,"other":{"value":"keep"}}`
		require.NoError(t, os.WriteFile(path, []byte(original), 0644))

		_, err := UpdateTags(filePath, func([]string) []string { return []string{"added"} })

		require.Error(t, err)
		data, err := os.ReadFile(path)
		require.NoError(t, err)
		assert.Equal(t, original, string(data))
	})
}

func TestWriteTagsPreservesOtherMetadata(t *testing.T) {
	projectPath := setupTestDir(t)
	path := PathForFile(projectPath, "testfolder", "note.md")
	require.NoError(t, os.WriteFile(path, []byte(`{"other":{"value":"keep"}}`), 0644))
	require.NoError(t, WriteTags(projectPath, "testfolder", "note.md", []string{"tag"}))
	data, err := os.ReadFile(path)
	require.NoError(t, err)
	assert.JSONEq(t, `{"other":{"value":"keep"},"tags":["tag"]}`, string(data))
}
