package search

import (
	"testing"

	"github.com/etesam913/bytebook/internal/notes/sidecar"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCreateAttachmentBleveDocument(t *testing.T) {
	t.Parallel()

	env := setupTestEnv(t)

	t.Run("should include tags from sidecar", func(t *testing.T) {
		folderName := "test-folder-tags"
		env.createFile(env.createTestFolder(folderName), "image.jpg", "fake")
		err := sidecar.WriteTags(env.TmpDir, folderName, "image.jpg", []string{"foo", "bar"})
		require.NoError(t, err)

		doc, err := createAttachmentBleveDocument(env.TmpDir, folderName, "image.jpg")
		require.NoError(t, err)
		assert.ElementsMatch(t, []string{"foo", "bar"}, doc.Tags)
		assert.NotEmpty(t, doc.CreatedDate)
		assert.Greater(t, doc.Size, int64(0))
	})

}
