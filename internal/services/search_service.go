package services

import (
	"log"
	"strconv"
	"strings"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/events"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/etesam913/bytebook/internal/util"
)

type SearchService struct {
	ProjectPath string
	Index       *search.IndexHolder
}

// Upper bound on tree-filter hits; far above any realistic vault size.
const TREE_FILTER_MAX_RESULTS = 10_000

func buildSearchAfterFromHit(sortValues []string, score float64, docID string) []string {
	if len(sortValues) >= 2 && sortValues[0] == "_score" {
		// Bleve returns "_score" as a sentinel in hit.Sort for score sorting.
		// SearchAfter needs the concrete score value for stable cursor pagination.
		return []string{strconv.FormatFloat(score, 'g', -1, 64), docID}
	}
	return append([]string{}, sortValues...)
}

// LinkedMention is a single note that links to a queried note.
type LinkedMention struct {
	Folder string `json:"folder"`
	Note   string `json:"note"`
}

func buildEncodedNoteURLPath(pathToNote string) string {
	trimmed := strings.Trim(pathToNote, "/")
	if trimmed == "" {
		return ""
	}

	encodedSegments := make([]string, 0, len(strings.Split(trimmed, "/")))
	for _, segment := range strings.Split(trimmed, "/") {
		if segment == "" {
			continue
		}
		encodedSegments = append(encodedSegments, events.EncodeLinkSegment(segment))
	}

	if len(encodedSegments) == 0 {
		return ""
	}

	return "/notes/" + strings.Join(encodedSegments, "/")
}

func splitNotePath(pathToNote string) (folder string, note string, ok bool) {
	trimmed := strings.Trim(pathToNote, "/")
	if trimmed == "" {
		return "", "", false
	}

	slashIdx := strings.LastIndex(trimmed, "/")
	if slashIdx == -1 {
		return "", trimmed, true
	}
	if slashIdx == len(trimmed)-1 {
		return "", "", false
	}

	return trimmed[:slashIdx], trimmed[slashIdx+1:], true
}

func (s *SearchService) FullTextSearch(searchQuery string, searchAfter []string, pageSize *int, includeFolders bool) config.BackendResponseWithData[search.FullTextSearchPage] {
	effectivePageSize := search.FULL_TEXT_SEARCH_PAGE_SIZE
	if pageSize != nil && *pageSize > 0 {
		effectivePageSize = *pageSize
	}

	// Build the boolean query and request using helpers for clarity
	totalQuery, sortOption := search.BuildBooleanQueryFromUserInput(searchQuery)
	request := search.CreateSearchRequest(search.ScopeSearchQuery(totalQuery, includeFolders), effectivePageSize+1, sortOption, searchAfter)

	// Small picker pages already bound highlight work; avoid a second search.
	if effectivePageSize <= search.FULL_TEXT_HIGHLIGHT_LIMIT {
		request.Highlight = bleve.NewHighlightWithStyle("html")
		request.Highlight.Fields = search.HIGHLIGHT_FIELDS
	}

	res, err := func() (*bleve.SearchResult, error) {
		idx := s.Index.RLock()
		defer s.Index.RUnlock()
		res, err := idx.Search(request)
		if err != nil {
			return nil, err
		}
		if request.Highlight == nil {
			// The extra hit is only a pagination sentinel and never needs a snippet.
			page := *res
			page.Hits = res.Hits[:min(len(res.Hits), effectivePageSize)]
			if err := search.HighlightSearchResults(idx, request.Query, &page); err != nil {
				return nil, err
			}
		}
		return res, nil
	}()
	if err != nil {
		log.Println("full text search failed:", err)
		return config.BackendResponseWithData[search.FullTextSearchPage]{
			Success: false, Message: "Could not search notes. Please try again.",
		}
	}

	hasMore := len(res.Hits) > effectivePageSize
	if hasMore {
		res.Hits = res.Hits[:effectivePageSize]
	}

	nextSearchAfter := []string{}
	if hasMore && len(res.Hits) > 0 {
		lastHit := res.Hits[len(res.Hits)-1]
		nextSearchAfter = buildSearchAfterFromHit(lastHit.Sort, lastHit.Score, lastHit.ID)
	}
	processedResults := search.ProcessDocumentSearchResults(res)

	page := search.FullTextSearchPage{
		Results:         processedResults,
		NextSearchAfter: nextSearchAfter,
		HasMore:         hasMore,
		Total:           res.Total,
	}
	return config.BackendResponseWithData[search.FullTextSearchPage]{Success: true, Data: page}
}

// TreeFilterResults preserves the backend sort decision alongside its ordered paths.
type TreeFilterResults struct {
	Paths    []string `json:"paths"`
	IsSorted bool     `json:"isSorted"`
}

// GetPathsFromSearchQuery runs the given filter-syntax query against the search
// index and returns the matching note and attachment paths in the requested order, in the form
// "<folder>/<fileName>" (or just "<fileName>" at the notes root). Returns
// Success: false when the index cannot be searched, so the tree can tell a
// broken index apart from a query that simply matched nothing.
func (s *SearchService) GetPathsFromSearchQuery(searchQuery string) config.BackendResponseWithData[TreeFilterResults] {
	totalQuery, sortOption := search.BuildBooleanQueryFromUserInput(searchQuery)

	// Tree filtering needs only document IDs, with no stored fields or scoring.
	request := bleve.NewSearchRequest(search.ScopeSearchQuery(totalQuery, false))
	request.Score = "none"
	request.SortBy([]string{"_id"})
	if sortOption != nil {
		fields, _ := sortOption.ToBleveSortFields()
		request.SortBy(fields)
	}
	request.Size = TREE_FILTER_MAX_RESULTS

	results, err := func() (*bleve.SearchResult, error) {
		idx := s.Index.RLock()
		defer s.Index.RUnlock()
		return idx.Search(request)
	}()
	if err != nil {
		log.Println("tree filter search failed:", err)
		return config.BackendResponseWithData[TreeFilterResults]{
			Success: false,
			Message: "Search index is unavailable",
			Data:    TreeFilterResults{Paths: []string{}, IsSorted: sortOption != nil},
		}
	}

	paths := make([]string, 0, len(results.Hits))
	// All note and attachment writers use the notes-relative path as the ID.
	// ScopeSearchQuery excludes folders and other document types.
	for _, hit := range results.Hits {
		paths = append(paths, hit.ID)
	}

	return config.BackendResponseWithData[TreeFilterResults]{
		Success: true,
		Data:    TreeFilterResults{Paths: paths, IsSorted: sortOption != nil},
	}
}

// GetAllSavedSearches returns all saved searches for the project
func (s *SearchService) GetAllSavedSearches() (config.BackendResponseWithData[[]search.SavedSearch], error) {
	searches, err := search.GetAllSavedSearches(s.ProjectPath)
	if err != nil {
		return config.BackendResponseWithData[[]search.SavedSearch]{
			Success: false,
			Message: userFacingError(err, "Could not load saved searches"),
			Data:    []search.SavedSearch{},
		}, nil
	}

	return config.BackendResponseWithData[[]search.SavedSearch]{
		Success: true,
		Data:    searches,
	}, nil
}

// AddSavedSearch adds a new saved search to the project
func (s *SearchService) AddSavedSearch(name, query string) config.BackendResponseWithoutData {
	err := search.AddSavedSearch(s.ProjectPath, name, query)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: userFacingError(err, "Could not add saved search"),
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

// RemoveSavedSearch removes a saved search from the project
func (s *SearchService) RemoveSavedSearch(name string) config.BackendResponseWithoutData {
	err := search.RemoveSavedSearch(s.ProjectPath, name)
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: userFacingError(err, "Could not remove saved search"),
		}
	}

	return config.BackendResponseWithoutData{
		Success: true,
	}
}

// GetLinkedMentions returns the list of notes whose markdown body contains an
// internal link to the given note. pathToNote is expected in the form
// "<folder>/<noteName>".
func (s *SearchService) GetLinkedMentions(pathToNote string, pageSize int) config.BackendResponseWithData[[]LinkedMention] {
	urlPath := buildEncodedNoteURLPath(pathToNote)
	if urlPath == "" {
		return config.BackendResponseWithData[[]LinkedMention]{
			Success: true,
			Data:    []LinkedMention{},
		}
	}

	hits := func() []string {
		idx := s.Index.RLock()
		defer s.Index.RUnlock()
		return events.FindNotesWithLink(idx, urlPath, pageSize)
	}()

	mentions := make([]LinkedMention, 0, len(hits))
	for _, hit := range hits {
		folder, note, ok := splitNotePath(hit)
		if !ok {
			continue
		}
		mentions = append(mentions, LinkedMention{
			Folder: folder,
			Note:   note,
		})
	}

	return config.BackendResponseWithData[[]LinkedMention]{
		Success: true,
		Data:    mentions,
	}
}

// RegenerateSearchIndex regenerates the search index by deleting the existing
// index and creating a new one with all files re-indexed. The swap runs under
// the index holder's write lock, so any in-flight Search/Batch callers finish
// before the old index is closed.
func (s *SearchService) RegenerateSearchIndex() config.BackendResponseWithoutData {
	err := s.Index.Swap(func(old bleve.Index) (bleve.Index, error) {
		return search.RegenerateSearchIndex(s.ProjectPath, old)
	})
	if err != nil {
		return config.BackendResponseWithoutData{
			Success: false,
			Message: userFacingError(err, "Could not regenerate search index"),
		}
	}

	util.EmitSearchIndexUpdate()
	return config.BackendResponseWithoutData{
		Success: true,
	}
}
