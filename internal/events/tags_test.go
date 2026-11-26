package events

import (
	"path/filepath"
	"testing"

	"github.com/etesam913/bytebook/internal/util"
	"github.com/stretchr/testify/assert"
)

func TestHandleTagsUpdateEvent(t *testing.T) {
	t.Parallel()

	t.Run("should re-index notes with updated tags", func(t *testing.T) {
		params := createTestParams(t)
		notesDir := setupNotesDir(t, params.ProjectPath)

		// Create note files with tags in frontmatter
		createNoteFile(t, notesDir, "folder1", "note1.md", `---
tags: [tag1, tag2]
---
# Note 1`)
		createNoteFile(t, notesDir, "folder1", "note2.md", `---
tags: [tag3]
---
# Note 2`)

		// Re-index notes with updated tags
		handleTagsUpdateEvent(params, util.TagsUpdateEventData{
			filepath.Join("folder1", "note1.md"): {"tag1", "tag2"},
			filepath.Join("folder1", "note2.md"): {"tag3"},
		})

		// Verify notes were indexed
		doc1, _ := rawIndex(params).Document("folder1/note1.md")
		assert.NotNil(t, doc1)

		doc2, _ := rawIndex(params).Document("folder1/note2.md")
		assert.NotNil(t, doc2)
	})

}
