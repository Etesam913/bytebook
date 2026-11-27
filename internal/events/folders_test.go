package events

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/notes/sidecar"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestHandleFolderCreateEvent(t *testing.T) {
	t.Parallel()

	t.Run("should index files from created folders in the background", func(t *testing.T) {
		params := createTestParams(t)
		createNoteInFolder(t, params.ProjectPath, "folder1", "one.md", "# one")
		createNoteInFolder(t, params.ProjectPath, "folder2", "two.md", "# two")

		handleFolderCreateEvent(params, []util.FolderCreateEventData{
			{FolderPath: "folder1"},
			{FolderPath: "folder2"},
		})

		require.Eventually(t, func() bool {
			doc, err := rawIndex(params).Document(filepath.Join("folder1", "one.md"))
			return err == nil && doc != nil
		}, 5*time.Second, 20*time.Millisecond)

		require.Eventually(t, func() bool {
			doc, err := rawIndex(params).Document(filepath.Join("folder2", "two.md"))
			return err == nil && doc != nil
		}, 5*time.Second, 20*time.Millisecond)
	})

	t.Run("should skip invalid entries", func(t *testing.T) {
		params := createTestParams(t)
		createNoteInFolder(t, params.ProjectPath, "f.1", "note.md", "# note")

		handleFolderCreateEvent(params, []util.FolderCreateEventData{
			{FolderPath: "f.1"},
			{},
			{FolderPath: ""},
		})

		require.Eventually(t, func() bool {
			doc, err := rawIndex(params).Document(filepath.Join("f.1", "note.md"))
			return err == nil && doc != nil
		}, 5*time.Second, 20*time.Millisecond)
	})
}

func TestDeleteFolderDocumentsFromIndex(t *testing.T) {
	t.Parallel()

	t.Run("deletes the folder and its descendants but not siblings with a shared prefix", func(t *testing.T) {
		params := createTestParams(t)
		createNoteInFolder(t, params.ProjectPath, "folder", "one.md", "# one")
		createNoteInFolder(t, params.ProjectPath, "folder/child", "two.md", "# two")
		createNoteInFolder(t, params.ProjectPath, "folder-other", "three.md", "# three")
		require.NoError(t, search.IndexFolderTree(params.ProjectPath, "", rawIndex(params)))

		idx := rawIndex(params)
		batch := idx.NewBatch()
		require.NoError(t, deleteFolderDocumentsFromIndex(idx, batch, "folder", 3))
		require.NoError(t, idx.Batch(batch))

		for _, gone := range []string{"folder/", "folder/child/", filepath.Join("folder", "one.md"), filepath.Join("folder", "child", "two.md")} {
			doc, err := idx.Document(gone)
			assert.NoError(t, err)
			assert.Nil(t, doc, gone)
		}

		doc, err := idx.Document(filepath.Join("folder-other", "three.md"))
		assert.NoError(t, err)
		assert.NotNil(t, doc)
	})

	t.Run("matches mixed case folder paths", func(t *testing.T) {
		params := createTestParams(t)
		folderPath := filepath.Join(params.ProjectPath, "notes", "Foo", "Bar")
		require.NoError(t, os.MkdirAll(folderPath, 0755))
		require.NoError(t, os.WriteFile(filepath.Join(folderPath, "image.png"), []byte("image"), 0644))
		require.NoError(t, search.IndexFolderTree(params.ProjectPath, "", rawIndex(params)))

		docID := filepath.Join("Foo", "Bar", "image.png")
		doc, err := rawIndex(params).Document(docID)
		require.NoError(t, err)
		require.NotNil(t, doc)

		deleteFoldersFromIndex(params, []util.FolderDeleteEventData{
			{FolderPath: filepath.Join("Foo", "Bar")},
		})

		doc, err = rawIndex(params).Document(docID)
		require.NoError(t, err)
		assert.Nil(t, doc)
	})

	t.Run("flushes full batches and leaves the remainder for the caller", func(t *testing.T) {
		params := createTestParams(t)
		const batchSize = 3
		noteCount := batchSize + 1
		for i := range noteCount {
			createNoteInFolder(t, params.ProjectPath, "big", fmt.Sprintf("note-%d.md", i), "# note")
		}

		require.NoError(t, search.IndexFolderTree(params.ProjectPath, "", rawIndex(params)))
		idx := rawIndex(params)
		countBefore, err := idx.DocCount()
		require.NoError(t, err)

		batch := idx.NewBatch()
		require.NoError(t, deleteFolderDocumentsFromIndex(idx, batch, "big", batchSize))

		assert.EqualValues(t, 2, batch.Size(), "a full batch should be flushed and reset")
		countAfterFlush, err := idx.DocCount()
		require.NoError(t, err)
		assert.Equal(t, countBefore-uint64(batchSize), countAfterFlush)

		require.NoError(t, idx.Batch(batch))
		countAfter, err := idx.DocCount()
		require.NoError(t, err)
		assert.Zero(t, countAfter)
	})

	t.Run("returns an error when the search fails", func(t *testing.T) {
		idx, err := search.OpenOrCreateIndex(t.TempDir())
		require.NoError(t, err)
		batch := idx.NewBatch()
		require.NoError(t, idx.Close())

		assert.Error(t, deleteFolderDocumentsFromIndex(idx, batch, "folder", 3))
	})
}

func TestDeleteFoldersFromIndex(t *testing.T) {
	t.Parallel()

	t.Run("should skip invalid entries and keep other folders intact", func(t *testing.T) {
		params := createTestParams(t)
		createNoteInFolder(t, params.ProjectPath, "folder1", "one.md", "# one")
		createNoteInFolder(t, params.ProjectPath, "folder2", "two.md", "# two")
		require.NoError(t, search.IndexFolderTree(params.ProjectPath, "", rawIndex(params)))

		deleteData := []util.FolderDeleteEventData{
			{FolderPath: "folder1"},
			{},
			{FolderPath: ""},
			{FolderPath: "non-existent"},
		}
		deleteFoldersFromIndex(params, deleteData)

		doc1, err := rawIndex(params).Document(filepath.Join("folder1", "one.md"))
		assert.NoError(t, err)
		assert.Nil(t, doc1)

		doc2, err := rawIndex(params).Document(filepath.Join("folder2", "two.md"))
		assert.NoError(t, err)
		assert.NotNil(t, doc2)
	})
}

func TestRewriteLinksForFolderRename(t *testing.T) {
	t.Parallel()

	const (
		noteB      = "[c](c.md) [a](../projects/a.md) ![i](img.png)"
		noteD      = "[b](../b.md) [a](../../projects/a.md)"
		noteHidden = "[a](../../projects/a.md)"
		noteA      = "[b](../ideas/b.md) [d](../ideas/sub/d.md) [o](../ideas-old/o.md) [x](https://x.com/ideas/b.md)"
	)

	// Builds an indexed tree, then moves the ideas folder on disk as the watcher would see it.
	setup := func(t *testing.T, newFolder string) (EventParams, func(path string) string) {
		t.Helper()
		params := createTestParams(t)
		notesDir := filepath.Join(params.ProjectPath, "notes")
		createNoteInFolder(t, params.ProjectPath, "ideas", "b.md", noteB)
		createNoteInFolder(t, params.ProjectPath, "ideas", "c.md", "# C")
		createNoteInFolder(t, params.ProjectPath, "ideas/sub", "d.md", noteD)
		createNoteInFolder(t, params.ProjectPath, "ideas/.hidden", "note.md", noteHidden)
		createNoteInFolder(t, params.ProjectPath, "ideas-old", "o.md", "# O")
		createNoteInFolder(t, params.ProjectPath, "projects", "a.md", noteA)
		addCreatedNotesToIndex(params, []util.FileCreateEventData{
			{FilePath: "ideas/b.md"},
			{FilePath: "ideas/c.md"},
			{FilePath: "ideas/sub/d.md"},
			{FilePath: "ideas-old/o.md"},
			{FilePath: "projects/a.md"},
		})

		require.NoError(t, os.MkdirAll(filepath.Dir(filepath.Join(notesDir, newFolder)), 0755))
		require.NoError(t, os.Rename(filepath.Join(notesDir, "ideas"), filepath.Join(notesDir, newFolder)))

		rewriteLinksForFolderRename(params, "ideas", newFolder)

		return params, func(path string) string {
			content, err := os.ReadFile(filepath.Join(notesDir, path))
			require.NoError(t, err)
			return string(content)
		}
	}

	t.Run("rename at the same depth only changes links into the folder", func(t *testing.T) {
		_, read := setup(t, "thoughts")

		assert.Equal(t, noteB, read("thoughts/b.md"))
		assert.Equal(t, noteD, read("thoughts/sub/d.md"))
		assert.Equal(t, noteHidden, read("thoughts/.hidden/note.md"))
		assert.Equal(
			t,
			"[b](../thoughts/b.md) [d](../thoughts/sub/d.md) [o](../ideas-old/o.md) [x](https://x.com/ideas/b.md)",
			read("projects/a.md"),
		)
	})

	t.Run("move to a different depth rewrites links that cross the folder boundary", func(t *testing.T) {
		_, read := setup(t, "archive/ideas")

		assert.Equal(t, "[c](c.md) [a](../../projects/a.md) ![i](img.png)", read("archive/ideas/b.md"))
		assert.Equal(t, "[b](../b.md) [a](../../../projects/a.md)", read("archive/ideas/sub/d.md"))
		assert.Equal(t, noteHidden, read("archive/ideas/.hidden/note.md"))
		assert.Equal(
			t,
			"[b](../archive/ideas/b.md) [d](../archive/ideas/sub/d.md) [o](../ideas-old/o.md) [x](https://x.com/ideas/b.md)",
			read("projects/a.md"),
		)
	})

	t.Run("folder rename event re-indexes notes with their rewritten links", func(t *testing.T) {
		params := createTestParams(t)
		notesDir := filepath.Join(params.ProjectPath, "notes")
		createNoteInFolder(t, params.ProjectPath, "ideas", "b.md", "[a](../projects/a.md)")
		createNoteInFolder(t, params.ProjectPath, "projects", "a.md", "# A")
		addCreatedNotesToIndex(params, []util.FileCreateEventData{{FilePath: "ideas/b.md"}, {FilePath: "projects/a.md"}})
		require.NoError(t, os.MkdirAll(filepath.Join(notesDir, "archive"), 0755))
		require.NoError(t, os.Rename(filepath.Join(notesDir, "ideas"), filepath.Join(notesDir, "archive/ideas")))

		handleFolderRenameEvent(params, []util.FolderRenameEventData{{OldFolderPath: "ideas", NewFolderPath: "archive/ideas"}})

		assert.Equal(t, []string{"archive/ideas/b.md"}, FindNotesWithLink(rawIndex(params), "projects/a.md", 10))
	})
}

func TestFolderRenamePreservesIndexedTags(t *testing.T) {
	t.Parallel()

	checkRename := func(t *testing.T, oldFolder, newFolder string) {
		params := createTestParams(t)
		idx := rawIndex(params)
		for _, subfolder := range []string{"", "child/deep"} {
			folder := filepath.Join(oldFolder, subfolder)
			createNoteInFolder(t, params.ProjectPath, folder, "note.md", "---\ntags: [markdown-tag]\n---\n# Note")
			require.NoError(t, os.WriteFile(filepath.Join(params.ProjectPath, "notes", folder, "photo.png"), []byte("image"), 0644))
			require.NoError(t, sidecar.WriteTags(params.ProjectPath, folder, "photo.png", []string{"sidecar-tag"}))
		}

		require.NoError(t, search.IndexFolderTree(params.ProjectPath, "", idx))
		tags, err := search.GetTags(idx)
		require.NoError(t, err)
		require.ElementsMatch(t, []string{"markdown-tag", "sidecar-tag"}, tags)

		require.NoError(t, os.Rename(filepath.Join(params.ProjectPath, "notes", oldFolder), filepath.Join(params.ProjectPath, "notes", newFolder)))
		handleFolderRenameEvent(params, []util.FolderRenameEventData{{OldFolderPath: oldFolder, NewFolderPath: newFolder}})

		for _, subfolder := range []string{"", "child"} {
			oldDoc, err := rawIndex(params).Document(filepath.Join(oldFolder, subfolder) + "/")
			require.NoError(t, err)
			assert.Nil(t, oldDoc)
		}

		newDoc, err := rawIndex(params).Document(newFolder + "/")
		require.NoError(t, err)
		assert.NotNil(t, newDoc)

		for _, subfolder := range []string{"", "child/deep"} {
			for _, file := range []string{"note.md", "photo.png"} {
				oldDoc, err := idx.Document(filepath.Join(oldFolder, subfolder, file))
				require.NoError(t, err)
				assert.Nil(t, oldDoc)
				request := bleve.NewSearchRequest(bleve.NewDocIDQuery([]string{filepath.Join(newFolder, subfolder, file)}))
				request.Fields = []string{search.FieldTags}
				result, err := idx.Search(request)
				require.NoError(t, err)
				if assert.Len(t, result.Hits, 1) {
					expectedTag := "markdown-tag"
					if file == "photo.png" {
						expectedTag = "sidecar-tag"
					}
					assert.Equal(t, expectedTag, result.Hits[0].Fields[search.FieldTags])
				}
			}

			tags, err := sidecar.ReadTags(params.ProjectPath, filepath.Join(newFolder, subfolder), "photo.png")
			require.NoError(t, err)
			assert.Equal(t, []string{"sidecar-tag"}, tags)
		}
	}
	t.Run("top level folder and descendants", func(t *testing.T) { checkRename(t, "old", "renamed") })
	t.Run("nested folder and descendants", func(t *testing.T) { checkRename(t, "parent/old", "parent/renamed") })
}

func TestFolderRenameIndexFailurePreservesPendingDeletes(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name      string
		batchSize int
		preserved bool
	}{
		{"pending deletes are discarded", 10, true},
		{"full batches remain committed", 1, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			params := createTestParams(t)
			params.batchSize = tc.batchSize
			createNoteInFolder(t, params.ProjectPath, "old", "note.md", "# Note")
			idx := rawIndex(params)
			require.NoError(t, search.IndexFolderTree(params.ProjectPath, "", idx))

			handleFolderRenameEvent(params, []util.FolderRenameEventData{
				{OldFolderPath: "old", NewFolderPath: "missing"},
			})

			for _, id := range []string{"old/", "old/note.md"} {
				doc, err := idx.Document(id)
				require.NoError(t, err)
				if tc.preserved {
					assert.NotNil(t, doc, id)
				} else {
					assert.Nil(t, doc, id)
				}
			}
		})
	}
}
