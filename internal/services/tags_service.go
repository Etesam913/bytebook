package services

import (
	"log"
	"path/filepath"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/notes"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type TagsService struct {
	ProjectPath string
	Index       *search.IndexHolder
	searchLimit int
}

var TAGS_SEARCH_LIMIT = 1000

type SetTagsRequest struct {
	NotePaths    []string `json:"notePaths"`
	TagsToAdd    []string `json:"tagsToAdd"`
	TagsToRemove []string `json:"tagsToRemove"`
}

func (t *TagsService) SetTagsOnNotes(request SetTagsRequest) config.BackendResponseWithoutData {
	eventData := util.TagsUpdateEventData{}

	for _, folderAndNoteName := range request.NotePaths {
		if _, err := notes.AddTags(t.ProjectPath, folderAndNoteName, request.TagsToAdd); err != nil {
			return config.BackendResponseWithoutData{
				Success: false,
				Message: "Failed to fully update tags",
			}
		}

		// The delete result is the final tag set after both operations.
		tags, err := notes.DeleteTags(t.ProjectPath, folderAndNoteName, request.TagsToRemove)
		if err != nil {
			return config.BackendResponseWithoutData{
				Success: false,
				Message: "Failed to fully update tags",
			}
		}

		eventData[folderAndNoteName] = tags
	}

	app := application.Get()
	if app != nil {
		// Updates Bleve; the index update event then refreshes the frontend.
		app.Event.EmitEvent(&application.CustomEvent{
			Name: util.EventTagsUpdate,
			Data: eventData,
		})
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

func (t *TagsService) GetTagsForNotes(
	folderAndNoteNames []string,
) config.BackendResponseWithData[map[string][]string] {

	tagsMap := make(map[string][]string)

	for _, folderAndNoteName := range folderAndNoteNames {
		tags, err := notes.GetTags(t.ProjectPath, folderAndNoteName)
		if err != nil {
			return config.BackendResponseWithData[map[string][]string]{
				Success: false,
				Message: "Failed to get tags for notes",
				Data:    map[string][]string{},
			}
		}

		tagsMap[folderAndNoteName] = tags
	}

	return config.BackendResponseWithData[map[string][]string]{
		Success: true,
		Data:    tagsMap,
	}
}

// Calls search.GetTags() to get all tags from the search index.
func (t *TagsService) GetTags() config.BackendResponseWithData[[]string] {
	var tags []string
	err := t.Index.Read(func(idx bleve.Index) error {
		var err error
		tags, err = search.GetTags(idx)
		return err
	})
	if err != nil {
		return config.BackendResponseWithData[[]string]{
			Success: false,
			Message: "Failed to get tags",
			Data:    []string{},
		}
	}

	return config.BackendResponseWithData[[]string]{
		Success: true,
		Data:    tags,
	}
}

// DeleteTags removes the specified tags from all notes that have them.
// It queries the search index for all notes with any of the specified tags,
// updates the search index to remove the tags, and removes the tags from
// the frontmatter of each affected note.
func (t *TagsService) DeleteTags(tagsToDelete []string) config.BackendResponseWithoutData {
	if len(tagsToDelete) == 0 {
		return config.BackendResponseWithoutData{
			Success: true,
		}
	}

	// Create a disjunction query to find all notes with any of the tags
	disjunctionQuery := bleve.NewDisjunctionQuery()
	for _, tag := range tagsToDelete {
		termQuery := bleve.NewTermQuery(tag)
		termQuery.SetField(search.FieldTags)
		disjunctionQuery.AddQuery(termQuery)
	}

	// Search for all notes with any of the tags
	searchRequest := bleve.NewSearchRequest(disjunctionQuery)
	searchRequest.Size = t.searchLimit
	if searchRequest.Size <= 0 {
		searchRequest.Size = TAGS_SEARCH_LIMIT
	}
	searchRequest.Fields = []string{search.FieldFolder, search.FieldFileName}
	searchRequest.SortBy([]string{"_id"})

	searchResult := &bleve.SearchResult{}

	err := t.Index.Read(func(idx bleve.Index) error {
		// Collect every page before changing tags or emitting indexing events.
		for {
			page, err := idx.Search(searchRequest)
			if err != nil {
				return err
			}
			searchResult.Hits = append(searchResult.Hits, page.Hits...)
			if len(page.Hits) < searchRequest.Size {
				return nil
			}
			searchRequest.SetSearchAfter(page.Hits[len(page.Hits)-1].Sort)
		}
	})
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: "Failed to search for notes with tags",
		}
	}

	// Process each note found
	eventData := util.TagsUpdateEventData{}

	for _, hit := range searchResult.Hits {
		folder := ""
		fileName := ""

		if folderField, ok := hit.Fields[search.FieldFolder]; ok {
			if folderStr, ok := folderField.(string); ok {
				folder = folderStr
			}
		}

		if fileNameField, ok := hit.Fields[search.FieldFileName]; ok {
			if fileNameStr, ok := fileNameField.(string); ok {
				fileName = fileNameStr
			}
		}

		if fileName == "" {
			continue
		}

		// Construct the folder/note path
		folderAndNoteName := fileName
		if folder != "" {
			folderAndNoteName = filepath.Join(folder, fileName)
		}

		updatedTags, err := notes.DeleteTags(t.ProjectPath, folderAndNoteName, tagsToDelete)
		if err != nil {
			// Log the error but continue processing other notes
			log.Printf("failed to delete tags from %s: %v", folderAndNoteName, err)
			continue
		}

		eventData[folderAndNoteName] = updatedTags
	}

	// Update Bleve; the index update event then refreshes the frontend.
	app := application.Get()
	if app != nil && len(eventData) > 0 {
		app.Event.EmitEvent(&application.CustomEvent{
			Name: util.EventTagsUpdate,
			Data: eventData,
		})
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}
