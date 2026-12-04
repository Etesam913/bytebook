package notes

import (
	"path/filepath"
	"slices"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/notes/sidecar"
	"github.com/etesam913/bytebook/internal/util"
)

// Tags live in frontmatter for notes and in the JSON sidecar for
// attachments. These helpers pick the store from the file extension.

func isMarkdownFile(folderAndFileName string) bool {
	return filepath.Ext(folderAndFileName) == ".md"
}

// GetTags returns the tags for the note or attachment at notes/<folderAndFileName>.
func GetTags(projectPath, folderAndFileName string) ([]string, error) {
	if isMarkdownFile(folderAndFileName) {
		tags, _, err := GetTagsFromNote(projectPath, folderAndFileName)
		return tags, err
	}
	return sidecar.GetTags(projectPath, folderAndFileName)
}

// TagChanges describes the additions and removals for one tag edit.
type TagChanges struct {
	Add    []string
	Remove []string
}

// UpdateTags applies both changes in one update and returns the resulting tags.
// A tag listed in both Add and Remove is removed.
func UpdateTags(projectPath, relativePath string, changes TagChanges) ([]string, error) {
	return updateTags(projectPath, relativePath, func(existing []string) []string {
		tags := util.UniqueTrimmed(append(existing, changes.Add...))
		return removeTags(tags, changes.Remove)
	})
}

// DeleteTags removes exact matches for tags already in the search index.
func DeleteTags(projectPath, relativePath string, tagsToDelete []string) ([]string, error) {
	return updateTags(projectPath, relativePath, func(existing []string) []string {
		return removeTags(existing, tagsToDelete)
	})
}

func removeTags(tags, toRemove []string) []string {
	return slices.DeleteFunc(tags, func(tag string) bool {
		return slices.Contains(toRemove, tag)
	})
}

func updateTags(projectPath, relativePath string, update func([]string) []string) ([]string, error) {
	path, err := config.NotesPath(projectPath, relativePath)
	if err != nil {
		return nil, err
	}
	if isMarkdownFile(path) {
		return updateMarkdownTags(path, update)
	}
	return sidecar.UpdateTags(path, update)
}
