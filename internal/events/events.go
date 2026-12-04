package events

import (
	"log"
	"maps"
	"slices"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/ingest"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type EventParams struct {
	App               *application.App
	ProjectPath       string
	Index             *search.IndexHolder
	batchSize         int
	notifyIndexUpdate func()
	// Required: folder-create events are always handed to the import coordinator.
	ImportCoordinator *ingest.BulkImportCoordinator
}

func ListenToEvents(params EventParams) {
	// File Events
	on(params, util.EventFileCreate, addCreatedNotesToIndex)
	on(params, util.EventFileRename, handleFileRenameEvent)
	on(params, util.EventFileDelete, handleFileDeleteEvent)
	on(params, util.EventFileWrite, updateNotesInIndex)

	// Folder Events
	on(params, util.EventFolderRename, handleFolderRenameEvent)
	on(params, util.EventFolderDelete, handleFolderDeleteEvent)
	on(params, util.EventFolderCreate, handleFolderCreateEvent)

	// Tag Events
	on(params, util.EventTagsUpdate, handleTagsUpdateEvent)
}

// on registers handle for eventName and only invokes it when the payload has type T.
func on[T any](params EventParams, eventName string, handle func(EventParams, T)) {
	params.App.Event.On(eventName, func(event *application.CustomEvent) {
		data, ok := event.Data.(T)
		if !ok {
			var want T
			log.Printf("%s: event data is not %T", eventName, want)
			return
		}

		log.Printf("%s: %q", eventName, eventPaths(data))
		handle(params, data)
	})
}

func eventPaths(data any) []string {
	var paths []string
	switch data := data.(type) {
	case []util.FileCreateEventData:
		for _, item := range data {
			paths = append(paths, item.FilePath)
		}
	case []util.FileRenameEventData:
		for _, item := range data {
			paths = append(paths, item.OldFilePath, item.NewFilePath)
		}
	case []util.FileDeleteEventData:
		for _, item := range data {
			paths = append(paths, item.FilePath)
		}
	case []util.FileWriteEventData:
		for _, item := range data {
			paths = append(paths, item.FilePath)
		}
	case []util.FolderCreateEventData:
		for _, item := range data {
			paths = append(paths, item.FolderPath)
		}
	case []util.FolderRenameEventData:
		for _, item := range data {
			paths = append(paths, item.OldFolderPath, item.NewFolderPath)
		}
	case []util.FolderDeleteEventData:
		for _, item := range data {
			paths = append(paths, item.FolderPath)
		}
	case util.TagsUpdateEventData:
		return slices.Sorted(maps.Keys(data))
	}
	return paths
}

// withBatch runs fn against the current index under the read lock and commits
// whatever fn left in the batch.
func (params EventParams) withBatch(fn func(idx bleve.Index, batch *bleve.Batch)) {
	committed := func() bool {
		idx := search.TrackBatches(params.Index.RLock())
		defer params.Index.RUnlock()

		batch := idx.NewBatch()
		fn(idx, batch)

		if batch.Size() > 0 {
			if err := idx.Batch(batch); err != nil {
				log.Println("Error indexing batch", err)
			}
		}

		return idx.Committed()
	}()

	if committed {
		if params.notifyIndexUpdate != nil {
			params.notifyIndexUpdate()
		} else {
			util.EmitSearchIndexUpdate()
		}
	}
}

func (params EventParams) effectiveBatchSize() int {
	if params.batchSize > 0 {
		return params.batchSize
	}
	return search.DEFAULT_BATCH_SIZE
}
