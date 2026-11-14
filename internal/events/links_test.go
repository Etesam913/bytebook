package events

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/etesam913/bytebook/internal/util"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// noteFile is a notes-relative path and the markdown written to it.
type noteFile struct {
	path    string
	content string
}

// renameIndexedFiles writes and indexes files, moves them on disk as the watcher would
// see it, then runs the link rewrite. Returns a reader for notes-relative paths.
func renameIndexedFiles(t *testing.T, files []noteFile, renames []util.FileRenameEventData) func(path string) string {
	t.Helper()
	params := createTestParams(t)
	notesDir := filepath.Join(params.ProjectPath, "notes")

	created := make([]util.FileCreateEventData, 0, len(files))
	for _, file := range files {
		folder, name := util.SplitFolderAndFile(file.path)
		createNoteInFolder(t, params.ProjectPath, folder, name, file.content)
		created = append(created, util.FileCreateEventData{FilePath: file.path})
	}
	addCreatedNotesToIndex(params, created)

	for _, rename := range renames {
		newPath := filepath.Join(notesDir, rename.NewFilePath)
		require.NoError(t, os.MkdirAll(filepath.Dir(newPath), 0755))
		require.NoError(t, os.Rename(filepath.Join(notesDir, rename.OldFilePath), newPath))
	}

	rewriteLinksForFileRenames(params, renames)

	return func(path string) string {
		content, err := os.ReadFile(filepath.Join(notesDir, path))
		require.NoError(t, err)
		return string(content)
	}
}

func TestRewriteLinksForFileRenames(t *testing.T) {
	t.Parallel()

	t.Run("rename in place updates linking notes and leaves the renamed note alone", func(t *testing.T) {
		read := renameIndexedFiles(t,
			[]noteFile{
				{"ideas/b.md", "[a](../projects/a.md)"},
				{"projects/a.md", "See [b](../ideas/b.md) and [again](../ideas/b.md#intro)."},
			},
			[]util.FileRenameEventData{{OldFilePath: "ideas/b.md", NewFilePath: "ideas/c.md"}},
		)

		assert.Equal(t, "See [b](../ideas/c.md) and [again](../ideas/c.md#intro).", read("projects/a.md"))
		assert.Equal(t, "[a](../projects/a.md)", read("ideas/c.md"))
	})

	t.Run("move rewrites the moved note's own links and the notes linking to it", func(t *testing.T) {
		read := renameIndexedFiles(t,
			[]noteFile{
				{"projects/a.md", "[b](../ideas/b.md) ![i](img.png) [x](https://x.com)"},
				{"ideas/b.md", "[a](../projects/a.md)"},
			},
			[]util.FileRenameEventData{{OldFilePath: "projects/a.md", NewFilePath: "archive/2024/a.md"}},
		)

		assert.Equal(t, "[b](../../ideas/b.md) ![i](../../projects/img.png) [x](https://x.com)", read("archive/2024/a.md"))
		assert.Equal(t, "[a](../archive/2024/a.md)", read("ideas/b.md"))
	})

	t.Run("follows both ends when a note and its target move together", func(t *testing.T) {
		read := renameIndexedFiles(t,
			[]noteFile{
				{"x/a.md", "[b](b.md)"},
				{"x/b.md", "# B"},
			},
			[]util.FileRenameEventData{
				{OldFilePath: "x/a.md", NewFilePath: "y/a.md"},
				{OldFilePath: "x/b.md", NewFilePath: "z/b.md"},
			},
		)

		assert.Equal(t, "[b](../z/b.md)", read("y/a.md"))
	})

	t.Run("attachment rename updates image links", func(t *testing.T) {
		read := renameIndexedFiles(t,
			[]noteFile{
				{"ideas/img.png", "png"},
				{"ideas/b.md", "![shot?width=10](img.png)"},
			},
			[]util.FileRenameEventData{{OldFilePath: "ideas/img.png", NewFilePath: "ideas/my pic (1).png"}},
		)

		assert.Equal(t, "![shot?width=10](my%20pic%20%281%29.png)", read("ideas/b.md"))
	})

	t.Run("leaves root-relative links and unrelated notes untouched", func(t *testing.T) {
		const oldFormat = "See [target](/notes/folder1/target.md) for info."
		const unrelated = "# Unrelated\n[other](other.md)"
		read := renameIndexedFiles(t,
			[]noteFile{
				{"folder1/target.md", "# Target"},
				{"folder1/linking.md", oldFormat},
				{"folder1/unrelated.md", unrelated},
			},
			[]util.FileRenameEventData{{OldFilePath: "folder1/target.md", NewFilePath: "folder1/renamed.md"}},
		)

		assert.Equal(t, oldFormat, read("folder1/linking.md"))
		assert.Equal(t, unrelated, read("folder1/unrelated.md"))
	})
}

func TestFindNotesWithLink(t *testing.T) {
	t.Parallel()

	params := createTestParams(t)
	createNoteInFolder(t, params.ProjectPath, "My Folder", "Target Note.md", "# Target")
	createNoteInFolder(t, params.ProjectPath, "My Folder", "Other.md", "# Other")
	createNoteInFolder(t, params.ProjectPath, "My Folder Extra", "Else.md", "# Else")
	createNoteInFolder(t, params.ProjectPath, "refs", "one.md", "# One\n[target](../My%20Folder/Target%20Note.md)")
	createNoteInFolder(t, params.ProjectPath, "refs", "two.md", "# Two\n[target](../My%20Folder/Target%20Note.md)")
	createNoteInFolder(t, params.ProjectPath, "refs", "three.md", "# Three\n[other](../My%20Folder/Other.md)")
	createNoteInFolder(t, params.ProjectPath, "refs", "four.md", "# Four\n[else](../My%20Folder%20Extra/Else.md)")
	addCreatedNotesToIndex(params, []util.FileCreateEventData{
		{FilePath: "My Folder/Target Note.md"},
		{FilePath: "My Folder/Other.md"},
		{FilePath: "My Folder Extra/Else.md"},
		{FilePath: "refs/one.md"},
		{FilePath: "refs/two.md"},
		{FilePath: "refs/three.md"},
		{FilePath: "refs/four.md"},
	})

	t.Run("matches the decoded target path", func(t *testing.T) {
		hits := FindNotesWithLink(rawIndex(params), "My Folder/Target Note.md", 10)
		assert.ElementsMatch(t, []string{"refs/one.md", "refs/two.md"}, hits)
	})

	t.Run("respects page size", func(t *testing.T) {
		hits := FindNotesWithLink(rawIndex(params), "My Folder/Target Note.md", 1)
		assert.Len(t, hits, 1)
	})

	t.Run("prefix lookup finds every note linking into a folder", func(t *testing.T) {
		hits := FindNotesWithLinkPrefix(rawIndex(params), "My Folder/", 10)
		assert.ElementsMatch(t, []string{"refs/one.md", "refs/two.md", "refs/three.md"}, hits)
	})
}
