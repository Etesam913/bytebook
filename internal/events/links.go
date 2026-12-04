package events

import (
	"log"
	"os"
	"path/filepath"

	"github.com/blevesearch/bleve/v2"
	"github.com/blevesearch/bleve/v2/search/query"
	"github.com/etesam913/bytebook/internal/notes"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
	"golang.org/x/sync/errgroup"
)

// rewriteNoteLinks rewrites the internal links of each note so they resolve from the
// note's current folder. sources maps a note's current notes-relative path to the
// folder its links were written against.
func rewriteNoteLinks(projectPath string, sources map[string]string, remap func(string) string) {
	workerGroup := new(errgroup.Group)
	workerGroup.SetLimit(util.WORKER_COUNT)

	for notePath, oldFolder := range sources {
		workerGroup.Go(func() error {
			absPath := filepath.Join(projectPath, "notes", notePath)
			content, err := os.ReadFile(absPath)
			if err != nil {
				log.Printf("Error reading note %s for link rewrite: %v", notePath, err)
				return nil
			}

			newFolder, _ := util.SplitFolderAndFile(notePath)
			markdown, changed := notes.RewriteLinks(notes.LinkRewriteOptions{
				Markdown:  string(content),
				OldFolder: filepath.ToSlash(oldFolder),
				NewFolder: filepath.ToSlash(newFolder),
				Remap:     remap,
			})

			if !changed {
				return nil
			}

			if err := os.WriteFile(absPath, []byte(markdown), 0644); err != nil {
				log.Printf("Error writing note %s after link rewrite: %v", notePath, err)
			}

			return nil
		})
	}

	if err := workerGroup.Wait(); err != nil {
		log.Printf("Error during link rewrite: %v", err)
	}
}

// rewriteLinksForFileRenames updates links after files are renamed or moved: notes
// that link to a renamed file, and the outgoing links of each moved note.
// It must run before the index is updated, while hits still carry the old paths.
func rewriteLinksForFileRenames(params EventParams, data []util.FileRenameEventData) {
	renamed := make(map[string]string, len(data))

	for _, item := range data {
		oldPath, newPath := filepath.ToSlash(item.OldFilePath), filepath.ToSlash(item.NewFilePath)
		if oldPath != newPath {
			renamed[oldPath] = newPath
		}
	}

	if len(renamed) == 0 {
		return
	}

	remap := func(target string) string {
		if newPath, ok := renamed[target]; ok {
			return newPath
		}
		return target
	}

	// Keyed by current path so a moved note that links to a moved note is rewritten once.
	sources := make(map[string]string)

	if params.Index != nil {
		idx := params.Index.RLock()

		for oldPath := range renamed {
			for _, hit := range FindNotesWithLink(idx, oldPath, search.MAX_BULK_LOOKUP_RESULTS) {
				hit = filepath.ToSlash(hit)
				sources[remap(hit)], _ = util.SplitFolderAndFile(hit)
			}
		}

		params.Index.RUnlock()
	}

	for oldPath, newPath := range renamed {
		if filepath.Ext(newPath) == ".md" {
			sources[newPath], _ = util.SplitFolderAndFile(oldPath)
		}
	}

	rewriteNoteLinks(params.ProjectPath, sources, remap)
}

// FindNotesWithLink queries the bleve index for notes that link to targetPath, a
// decoded notes-relative path (e.g. "folder/note.md"). Returns the linking notes' paths.
func FindNotesWithLink(index bleve.Index, targetPath string, pageSize int) []string {
	termQuery := bleve.NewTermQuery(targetPath)
	termQuery.SetField(search.FieldLinks)

	return findNotesByLinkQuery(index, termQuery, pageSize)
}

// FindNotesWithLinkPrefix queries the bleve index for notes with a link whose target
// starts with targetPrefix, e.g. "ideas/" for every note linking into that folder.
// Returns the linking notes' paths.
func FindNotesWithLinkPrefix(index bleve.Index, targetPrefix string, pageSize int) []string {
	prefixQuery := bleve.NewPrefixQuery(targetPrefix)
	prefixQuery.SetField(search.FieldLinks)

	return findNotesByLinkQuery(index, prefixQuery, pageSize)
}

func findNotesByLinkQuery(index bleve.Index, linkQuery query.Query, pageSize int) []string {
	if index == nil {
		return nil
	}

	searchRequest := bleve.NewSearchRequest(linkQuery)

	if pageSize > 0 {
		searchRequest.Size = pageSize
	} else {
		searchRequest.Size = search.MAX_BULK_LOOKUP_RESULTS
	}

	searchRequest.Fields = []string{}

	result, err := index.Search(searchRequest)
	if err != nil {
		log.Printf("Error searching for notes by link: %v", err)
		return nil
	}

	paths := make([]string, 0, len(result.Hits))

	for _, hit := range result.Hits {
		paths = append(paths, hit.ID)
	}

	return paths
}
