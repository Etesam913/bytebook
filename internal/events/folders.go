package events

import (
	"fmt"
	"io/fs"
	"log"
	"path/filepath"
	"strings"

	"github.com/blevesearch/bleve/v2"
	"github.com/blevesearch/bleve/v2/search/query"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
)

func handleFolderDeleteEvent(params EventParams, data []util.FolderDeleteEventData) {
	for _, item := range data {
		if item.FolderPath == "" {
			continue
		}
		if err := config.DeletePinnedPath(params.ProjectPath, item.FolderPath); err != nil {
			log.Printf("Error updating pinned notes for folder delete %s: %v", item.FolderPath, err)
		}
	}

	deleteFoldersFromIndex(params, data)
}

func handleFolderCreateEvent(params EventParams, data []util.FolderCreateEventData) {
	for _, folder := range data {
		if folder.FolderPath == "" {
			log.Println("Folder create event data missing folderPath")
			continue
		}

		params.ImportCoordinator.EnqueueFolderImport(folder.FolderPath)
	}
}

// createFolderAndDescendantsQuery builds a query that matches documents in the
// given folder AND any nested subfolders. Folder fields are normalized to
// lowercase by the index analyzer.
func createFolderAndDescendantsQuery(folderPath string) query.Query {
	lower := strings.ToLower(folderPath)

	folderQuery := bleve.NewDisjunctionQuery()
	exactQuery := bleve.NewTermQuery(lower)
	exactQuery.SetField(search.FieldFolder)
	folderQuery.AddQuery(exactQuery)

	prefixQuery := bleve.NewPrefixQuery(lower + "/")
	prefixQuery.SetField(search.FieldFolder)
	folderQuery.AddQuery(prefixQuery)
	folderQuery.AddQuery(bleve.NewDocIDQuery([]string{folderPath + "/"}))

	return folderQuery
}

// deleteFolderDocumentsFromIndex queues deletes for every document in folderPath and its
// subfolders. Full batches are flushed as they fill; the caller flushes the remainder.
// Returns search or batch errors without continuing past a failed batch.
func deleteFolderDocumentsFromIndex(idx bleve.Index, batch *bleve.Batch, folderPath string, batchSize int) error {
	searchRequest := bleve.NewSearchRequest(createFolderAndDescendantsQuery(folderPath))
	searchRequest.Size = batchSize
	searchRequest.SortBy([]string{"_id"})

	for {
		searchResult, err := idx.Search(searchRequest)
		if err != nil {
			return fmt.Errorf("searching for documents in folder %s: %w", folderPath, err)
		}
		if len(searchResult.Hits) == 0 {
			return nil
		}

		for _, hit := range searchResult.Hits {
			batch.Delete(hit.ID)
			if err := search.FlushBatchIfFull(idx, batch, batchSize); err != nil {
				return fmt.Errorf("flushing folder deletes: %w", err)
			}
		}

		searchRequest.SetSearchAfter(searchResult.Hits[len(searchResult.Hits)-1].Sort)
	}
}

func deleteFoldersFromIndex(params EventParams, data []util.FolderDeleteEventData) {
	params.withBatch(func(idx bleve.Index, batch *bleve.Batch) {
		for _, eventData := range data {
			folderPath := eventData.FolderPath
			if folderPath == "" {
				log.Println("Folder delete event data missing folderPath")
				continue
			}

			if err := deleteFolderDocumentsFromIndex(idx, batch, folderPath, params.effectiveBatchSize()); err != nil {
				log.Printf("Error deleting documents for folder %s: %v", folderPath, err)
			}
		}
	})
}

func handleFolderRenameEvent(params EventParams, data []util.FolderRenameEventData) {
	// Update markdown files before re-indexing so the new folder's indexed links
	// reflect the rewritten file contents immediately.
	for _, eventData := range data {
		oldFolderPath := eventData.OldFolderPath
		newFolderPath := eventData.NewFolderPath

		if oldFolderPath == "" {
			log.Println("Folder rename event data missing oldFolderPath")
			continue
		}
		if newFolderPath == "" {
			log.Println("Folder rename event data missing newFolderPath")
			continue
		}

		if err := config.RenamePinnedPath(config.PinnedPathRename{
			ProjectPath: params.ProjectPath,
			OldPath:     oldFolderPath,
			NewPath:     newFolderPath,
		}); err != nil {
			log.Printf("Error updating pinned notes for folder rename %s -> %s: %v", oldFolderPath, newFolderPath, err)
		}

		rewriteLinksForFolderRename(params, oldFolderPath, newFolderPath)
		renameFolderInIndex(params, oldFolderPath, newFolderPath)
	}
}

func renameFolderInIndex(params EventParams, oldFolderPath, newFolderPath string) {
	params.withBatch(func(idx bleve.Index, batch *bleve.Batch) {
		if err := deleteFolderDocumentsFromIndex(idx, batch, oldFolderPath, params.effectiveBatchSize()); err != nil {
			batch.Reset()
			log.Printf("Error deleting documents for folder %s: %v", oldFolderPath, err)
			return
		}

		if err := search.IndexFolderTreeToBatch(batch, search.FolderIndexOptions{
			ProjectPath: params.ProjectPath,
			Folder:      newFolderPath,
			Index:       idx,
			BatchSize:   params.effectiveBatchSize(),
		}); err != nil {
			batch.Reset()
			log.Printf("Error re-indexing folder %s: %v", newFolderPath, err)
		}
	})
}

// rewriteLinksForFolderRename updates links after a folder is renamed or moved: notes
// inside it (links crossing the folder boundary change, links between its own notes
// do not) and notes elsewhere that link into it.
// It must run before the index is updated, while hits still carry the old paths.
func rewriteLinksForFolderRename(params EventParams, oldFolderPath, newFolderPath string) {
	oldPrefix := strings.TrimSuffix(filepath.ToSlash(oldFolderPath), "/") + "/"
	newPrefix := strings.TrimSuffix(filepath.ToSlash(newFolderPath), "/") + "/"

	remap := func(target string) string {
		if rest, found := strings.CutPrefix(target, oldPrefix); found {
			return newPrefix + rest
		}
		return target
	}

	// Keyed by current path; the value is the folder the note's links were written against.
	sources := make(map[string]string)

	if params.Index != nil {
		idx := params.Index.RLock()
		hits := FindNotesWithLinkPrefix(idx, oldPrefix, search.MAX_BULK_LOOKUP_RESULTS)
		params.Index.RUnlock()

		for _, hit := range hits {
			hit = filepath.ToSlash(hit)
			sources[remap(hit)], _ = util.SplitFolderAndFile(hit)
		}
	}

	notesRoot := filepath.Join(params.ProjectPath, "notes")
	newFolderOnDisk := filepath.Join(notesRoot, newFolderPath)

	err := filepath.WalkDir(newFolderOnDisk, func(pathToFile string, entry fs.DirEntry, err error) error {
		if err != nil {
			log.Printf("Error walking path %s: %v", pathToFile, err)
			return nil
		}
		if entry.IsDir() {
			if strings.HasPrefix(entry.Name(), ".") {
				return filepath.SkipDir
			}
			return nil
		}

		if filepath.Ext(entry.Name()) != ".md" {
			return nil
		}

		relPath, err := filepath.Rel(notesRoot, pathToFile)
		if err != nil {
			log.Printf("Error resolving note path %s: %v", pathToFile, err)
			return nil
		}

		newPath := filepath.ToSlash(relPath)
		oldPath := oldPrefix + strings.TrimPrefix(newPath, newPrefix)
		sources[newPath], _ = util.SplitFolderAndFile(oldPath)

		return nil
	})

	if err != nil {
		log.Printf("Error walking directory %s: %v", newFolderOnDisk, err)
	}

	rewriteNoteLinks(params.ProjectPath, sources, remap)
}
