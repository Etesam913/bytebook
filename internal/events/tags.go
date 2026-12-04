package events

import (
	"log"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
)

// handleTagsUpdateEvent re-indexes every note whose tags changed.
// Each note replaces its existing index document, which shares its id.
func handleTagsUpdateEvent(params EventParams, data util.TagsUpdateEventData) {
	params.withBatch(func(idx bleve.Index, batch *bleve.Batch) {
		for folderAndNoteName := range data {
			folder, fileName := util.SplitFolderAndFile(folderAndNoteName)
			if err := search.IndexFile(batch, search.IndexFileOptions{
				ProjectPath: params.ProjectPath,
				Folder:      folder,
				FileName:    fileName,
			}); err != nil {
				log.Printf("Error adding %s to batch: %v", folderAndNoteName, err)
			}
		}
	})
}
