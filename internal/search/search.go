package search

import (
	"fmt"
	"regexp"
	"strings"

	"github.com/blevesearch/bleve/v2"
	blevesearch "github.com/blevesearch/bleve/v2/search"
	"github.com/blevesearch/bleve/v2/search/query"
	"github.com/etesam913/bytebook/internal/util"
)

const FULL_TEXT_SEARCH_PAGE_SIZE = 100

// CreateSearchRequest creates a search request with common options
// used by the application without loading highlight locations or fragments.
func CreateSearchRequest(q query.Query, limit int, sortOption *SearchSortOption, searchAfter []string) *bleve.SearchRequest {
	req := bleve.NewSearchRequest(q)
	req.Fields = []string{FieldType, FieldFolder, FieldFileName, FieldLastUpdated, FieldCreatedDate, FieldSize, FieldTags}
	req.Size = limit
	if sortOption != nil {
		if sortFields, ok := sortOption.ToBleveSortFields(); ok {
			req.SortBy(sortFields)
		}
	} else {
		req.SortBy([]string{"-_score", "_id"})
	}
	if len(searchAfter) > 0 {
		req.SetSearchAfter(searchAfter)
	}
	return req
}

// FULL_TEXT_HIGHLIGHT_LIMIT bounds snippet work independently of the page size.
const FULL_TEXT_HIGHLIGHT_LIMIT = 15

// HighlightSearchResults attaches Bleve snippets to the first hits without changing
// the page's ranking, scores, sort values, or total. The caller holds the index lock.
func HighlightSearchResults(idx bleve.Index, q query.Query, page *bleve.SearchResult) error {
	count := min(len(page.Hits), FULL_TEXT_HIGHLIGHT_LIMIT)
	if count == 0 {
		return nil
	}
	ids := make([]string, count)
	for i, hit := range page.Hits[:count] {
		ids[i] = hit.ID
	}
	request := bleve.NewSearchRequest(bleve.NewConjunctionQuery(q, bleve.NewDocIDQuery(ids)))
	request.Size = count
	request.Highlight = bleve.NewHighlightWithStyle("html")
	request.Highlight.Fields = HIGHLIGHT_FIELDS
	highlights, err := idx.Search(request)
	if err != nil {
		return fmt.Errorf("highlight search results: %w", err)
	}
	fragments := make(map[string]blevesearch.FieldFragmentMap, count)
	for _, hit := range highlights.Hits {
		fragments[hit.ID] = hit.Fragments
	}
	for _, hit := range page.Hits[:count] {
		hit.Fragments = fragments[hit.ID]
	}
	return nil
}

// HighlightResult represents a single highlight with its type
type HighlightResult struct {
	Content         string `json:"content"`
	IsCode          bool   `json:"isCode"`
	HighlightedTerm string `json:"highlightedTerm"`
}

// NoteFields contains extracted fields from a note search hit
type NoteFields struct {
	Tags        []string
	LastUpdated string
	Created     string
}

// SearchResult represents one search hit returned to the frontend
type SearchResult struct {
	Type        string            `json:"type"`
	Folder      string            `json:"folder"`
	Name        string            `json:"name"`
	LastUpdated string            `json:"lastUpdated"`
	Created     string            `json:"created"`
	Tags        []string          `json:"tags"`
	Highlights  []HighlightResult `json:"highlights"`
}

type FullTextSearchPage struct {
	Results         []SearchResult `json:"results"`
	NextSearchAfter []string       `json:"nextSearchAfter"`
	HasMore         bool           `json:"hasMore"`
	Total           uint64         `json:"total"`
}

// hasHighlightContent checks if a fragment contains actual highlighted content
func hasHighlightContent(fragment string) bool {
	return strings.Contains(fragment, "<mark>")
}

// Matches content inside <mark> tags
var highlightTagRegex = regexp.MustCompile(`<mark>(.*?)</mark>`)

// extractHighlightedText extracts the text content from the first <mark> tag in a fragment.
// Returns the text from the first highlighted portion, or empty string if none found.
func extractHighlightedText(fragment string) string {
	match := highlightTagRegex.FindStringSubmatch(fragment)

	if len(match) > 1 {
		return match[1]
	}

	return ""
}

// extractTags extracts tags from a search hit
func extractTags(hit *blevesearch.DocumentMatch) []string {
	var tags []string
	if tagsField, ok := hit.Fields[FieldTags]; ok {
		switch t := tagsField.(type) {
		case []interface{}:
			for _, tag := range t {
				if tagStr, ok := tag.(string); ok {
					tags = append(tags, tagStr)
				}
			}
		case []string:
			tags = t
		case string:
			tags = []string{t}
		}
	}
	return tags
}

// extractNoteFields extracts note-specific fields (tags, lastUpdated, created) from a search hit
func extractNoteFields(hit *blevesearch.DocumentMatch) NoteFields {
	tags := extractTags(hit)

	// last_updated is stored as a datetime; retrieve as string if present
	lastUpdated := ""
	if lu, ok := hit.Fields[FieldLastUpdated]; ok {
		switch t := lu.(type) {
		case string:
			lastUpdated = t
		default:
			lastUpdated = ""
		}
	}

	// created date is stored as a datetime; retrieve as string if present
	created := ""
	if cd, ok := hit.Fields[FieldCreatedDate]; ok {
		switch t := cd.(type) {
		case string:
			created = t
		default:
			created = ""
		}
	}

	return NoteFields{
		Tags:        tags,
		LastUpdated: lastUpdated,
		Created:     created,
	}
}

// extractHighlights extracts highlight fragments from a search hit
func extractHighlights(hit *blevesearch.DocumentMatch) []HighlightResult {
	highlights := []HighlightResult{}
	seen := util.Set[string]{}

	if hit.Fragments != nil {
		// Process highlights for all highlight fields
		for _, field := range HIGHLIGHT_FIELDS {
			if frags, ok := hit.Fragments[field]; ok {
				for _, frag := range frags {
					if !seen.Has(frag) {
						seen.Add(frag)
						if hasHighlightContent(frag) {
							highlights = append(highlights, HighlightResult{
								Content:         frag,
								IsCode:          field == FieldCodeContent,
								HighlightedTerm: extractHighlightedText(frag),
							})
						}
					}
				}
			}
		}
	}

	return highlights
}

// processNoteResult processes a note search hit
func processNoteResult(hit *blevesearch.DocumentMatch) *SearchResult {
	folder, folderOk := hit.Fields[FieldFolder].(string)
	if !folderOk {
		return nil
	}

	fileName, fileNameOk := hit.Fields[FieldFileName].(string)
	if !fileNameOk {
		return nil
	}

	fields := extractNoteFields(hit)
	highlights := extractHighlights(hit)

	return &SearchResult{
		Type:        NOTE_TYPE,
		Folder:      folder,
		Name:        fileName,
		LastUpdated: fields.LastUpdated,
		Created:     fields.Created,
		Tags:        fields.Tags,
		Highlights:  highlights,
	}
}

// processAttachmentResult processes an attachment search hit
func processAttachmentResult(hit *blevesearch.DocumentMatch) *SearchResult {
	folder, folderOk := hit.Fields[FieldFolder].(string)
	if !folderOk {
		return nil
	}

	fileName, fileNameOk := hit.Fields[FieldFileName].(string)
	if !fileNameOk {
		return nil
	}

	tags := extractTags(hit)
	highlights := extractHighlights(hit)
	created := ""
	if cd, ok := hit.Fields[FieldCreatedDate]; ok {
		if createdDate, ok := cd.(string); ok {
			created = createdDate
		}
	}

	return &SearchResult{
		Type:        ATTACHMENT_TYPE,
		Folder:      folder,
		Name:        fileName,
		LastUpdated: "", // Attachments don't have lastUpdated
		Created:     created,
		Tags:        tags,
		Highlights:  highlights,
	}
}

// ProcessDocumentSearchResults converts Bleve search results into SearchResult structs
// for frontend consumption. It extracts type, folder, file_name, last_updated fields
// and highlight fragments from the search hits.
func ProcessDocumentSearchResults(searchResult *bleve.SearchResult) []SearchResult {
	if searchResult == nil {
		return []SearchResult{}
	}

	results := []SearchResult{}

	for _, hit := range searchResult.Hits {
		// Extract document type (note or attachment)
		docType := ""
		if typeField, ok := hit.Fields[FieldType]; ok {
			if typeStr, ok := typeField.(string); ok {
				docType = typeStr
			}
		}

		var result *SearchResult

		switch docType {
		case NOTE_TYPE:
			result = processNoteResult(hit)
		case FOLDER_TYPE:
			folder, folderOK := hit.Fields[FieldFolder].(string)
			name, nameOK := hit.Fields[FieldFileName].(string)
			if folderOK && nameOK {
				result = &SearchResult{Type: FOLDER_TYPE, Folder: folder, Name: name, Highlights: []HighlightResult{}}
			}
		case ATTACHMENT_TYPE:
			result = processAttachmentResult(hit)
		default:
			// Unknown type, skip
			continue
		}

		if result != nil {
			results = append(results, *result)
		}
	}

	return results
}

const TAGS_SEARCH_LIMIT = 1000

// GetTags retrieves a list of all unique tags from the search index.
// It performs a faceted search on the "tags" field and returns the tags
// as a slice of strings in the response data. If the search fails or no
// facet result is found, it returns an error response.
func GetTags(searchIndex bleve.Index) ([]string, error) {
	searchRequest := bleve.NewSearchRequest(bleve.NewMatchAllQuery())
	searchRequest.Size = 0

	// Create a terms facet on field "tags"
	facetRequest := bleve.NewFacetRequest(FieldTags, TAGS_SEARCH_LIMIT)
	searchRequest.AddFacet(FieldTags, facetRequest)

	searchResult, err := searchIndex.Search(searchRequest)
	if err != nil {
		return []string{}, err
	}

	facetResult := searchResult.Facets[FieldTags]
	if facetResult == nil {
		// No tags in the index yet, return empty array
		return []string{}, nil
	}

	terms := facetResult.Terms.Terms()
	if terms == nil {
		// No terms found, return empty array
		return []string{}, nil
	}

	tags := make([]string, 0, len(terms))
	for _, t := range terms {
		tags = append(tags, t.Term)
	}
	return tags, nil
}
