package search

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// helper to create temp project dir, search dir, and saved-searches.json path
func setupTempSearchDir(t *testing.T) (projectDir, searchDir, savedSearchesPath string) {
	projectDir = t.TempDir()
	searchDir = filepath.Join(projectDir, "search")
	err := os.MkdirAll(searchDir, 0755)
	require.NoError(t, err)
	savedSearchesPath = filepath.Join(searchDir, "saved-searches.json")
	return
}

func TestGetAllSavedSearches(t *testing.T) {
	t.Parallel()

	projectDir, _, savedSearchesPath := setupTempSearchDir(t)

	t.Run("should return an error for invalid JSON", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)
		require.NoError(t, os.WriteFile(savedSearchesPath, []byte(`{"searches":[`), 0644))

		searches, err := GetAllSavedSearches(projectDir)

		assert.Error(t, err)
		assert.Nil(t, searches)
	})

	t.Run("should return an error when the file cannot be read", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)
		require.NoError(t, os.Mkdir(savedSearchesPath, 0755))

		searches, err := GetAllSavedSearches(projectDir)

		assert.Error(t, err)
		assert.Nil(t, searches)
	})

	t.Run("should return empty slice when file doesn't exist", func(t *testing.T) {
		searches, err := GetAllSavedSearches(projectDir)
		assert.NoError(t, err)
		assert.Empty(t, searches)
	})

	t.Run("should return a non-nil empty slice for an empty JSON object", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)
		require.NoError(t, os.WriteFile(savedSearchesPath, []byte("{}"), 0644))

		searches, err := GetAllSavedSearches(projectDir)

		assert.NoError(t, err)
		assert.Equal(t, []SavedSearch{}, searches)
	})

	t.Run("should return saved searches from valid JSON file", func(t *testing.T) {
		// Write test data to file
		err := os.WriteFile(savedSearchesPath, []byte(`{"searches":[{"name":"test search","query":"test query"},{"name":"another search","query":"another query"}]}`), 0644)
		require.NoError(t, err)

		searches, err := GetAllSavedSearches(projectDir)
		assert.NoError(t, err)
		assert.Len(t, searches, 2)
		assert.Equal(t, "test search", searches[0].Name)
		assert.Equal(t, "test query", searches[0].Query)
		assert.Equal(t, "another search", searches[1].Name)
		assert.Equal(t, "another query", searches[1].Query)
	})
}

func TestAddSavedSearch(t *testing.T) {
	t.Parallel()

	t.Run("should create a missing saved searches file", func(t *testing.T) {
		projectDir, _, _ := setupTempSearchDir(t)

		err := AddSavedSearch(projectDir, SavedSearch{Name: "new search", Query: "new query"})

		require.NoError(t, err)
		searches, err := GetAllSavedSearches(projectDir)
		require.NoError(t, err)
		assert.Equal(t, []SavedSearch{{Name: "new search", Query: "new query"}}, searches)
	})

	t.Run("should preserve invalid JSON without adding a search", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)
		original := []byte(`{"searches":[{"name":"existing search","query":"existing query"}]`)
		require.NoError(t, os.WriteFile(savedSearchesPath, original, 0644))

		err := AddSavedSearch(projectDir, SavedSearch{Name: "new search", Query: "new query"})

		assert.Error(t, err)
		contents, readErr := os.ReadFile(savedSearchesPath)
		require.NoError(t, readErr)
		assert.Equal(t, original, contents)
	})

	t.Run("should reject an empty file without overwriting it", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)
		require.NoError(t, os.WriteFile(savedSearchesPath, nil, 0644))

		err := AddSavedSearch(projectDir, SavedSearch{Name: "new search", Query: "new query"})

		assert.Error(t, err)
		contents, readErr := os.ReadFile(savedSearchesPath)
		require.NoError(t, readErr)
		assert.Empty(t, contents)
	})

	t.Run("should add search to empty file", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)

		// Create empty saved searches file
		err := os.WriteFile(savedSearchesPath, []byte("{}"), 0644)
		require.NoError(t, err)

		err = AddSavedSearch(projectDir, SavedSearch{Name: "test search", Query: "test query"})
		assert.NoError(t, err)

		searches, err := GetAllSavedSearches(projectDir)
		assert.NoError(t, err)
		assert.Len(t, searches, 1)
		assert.Equal(t, "test search", searches[0].Name)
		assert.Equal(t, "test query", searches[0].Query)
	})

	t.Run("should add search to existing file", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)

		// Create empty saved searches file
		err := os.WriteFile(savedSearchesPath, []byte("{}"), 0644)
		require.NoError(t, err)

		// Add first search
		err = AddSavedSearch(projectDir, SavedSearch{Name: "first search", Query: "first query"})
		require.NoError(t, err)

		// Add second search
		err = AddSavedSearch(projectDir, SavedSearch{Name: "second search", Query: "second query"})
		assert.NoError(t, err)

		searches, err := GetAllSavedSearches(projectDir)
		assert.NoError(t, err)
		assert.Len(t, searches, 2)
		assert.Equal(t, "first search", searches[0].Name)
		assert.Equal(t, "second search", searches[1].Name)
	})

	t.Run("should return error when adding duplicate search name", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)

		// Create empty saved searches file
		err := os.WriteFile(savedSearchesPath, []byte("{}"), 0644)
		require.NoError(t, err)

		// Add first search
		err = AddSavedSearch(projectDir, SavedSearch{Name: "duplicate search", Query: "first query"})
		require.NoError(t, err)

		// Try to add search with same name
		err = AddSavedSearch(projectDir, SavedSearch{Name: "duplicate search", Query: "second query"})
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")

		// Should still have only one search
		searches, err := GetAllSavedSearches(projectDir)
		assert.NoError(t, err)
		assert.Len(t, searches, 1)
	})
}

func TestRemoveSavedSearch(t *testing.T) {
	t.Parallel()

	t.Run("should return error when trying to remove non-existent search", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)

		// Create empty saved searches file
		err := os.WriteFile(savedSearchesPath, []byte("{}"), 0644)
		require.NoError(t, err)

		err = RemoveSavedSearch(projectDir, "non-existent search")
		assert.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})

	t.Run("should remove existing search", func(t *testing.T) {
		projectDir, _, savedSearchesPath := setupTempSearchDir(t)

		// Create empty saved searches file
		err := os.WriteFile(savedSearchesPath, []byte("{}"), 0644)
		require.NoError(t, err)

		// Add test searches
		err = AddSavedSearch(projectDir, SavedSearch{Name: "search to remove", Query: "query"})
		require.NoError(t, err)
		err = AddSavedSearch(projectDir, SavedSearch{Name: "search to keep", Query: "query"})
		require.NoError(t, err)

		// Remove one search
		err = RemoveSavedSearch(projectDir, "search to remove")
		assert.NoError(t, err)

		// Should have only one search left
		searches, err := GetAllSavedSearches(projectDir)
		assert.NoError(t, err)
		assert.Len(t, searches, 1)
		assert.Equal(t, "search to keep", searches[0].Name)
	})
}
