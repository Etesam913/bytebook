package search

import (
	"fmt"
	"strings"
	"testing"

	"github.com/blevesearch/bleve/v2"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func highlightTestIndex(t testing.TB, count int) bleve.Index {
	t.Helper()
	idx, err := OpenOrCreateIndex(t.TempDir())
	require.NoError(t, err)
	t.Cleanup(func() { require.NoError(t, idx.Close()) })
	batch := idx.NewBatch()
	for i := range count {
		doc := NoteBleveDocument{
			Type:             NOTE_TYPE,
			Folder:           "Notes",
			FileName:         fmt.Sprintf("%03d.md", i),
			TextContent:      strings.Repeat("A function returns a useful value. ", 100),
			TextContentNgram: "A function returns a useful value.",
			CodeContent:      []string{"function", strings.Repeat("function example() { return value; }\n", 100)},
		}
		require.NoError(t, batch.Index("Notes/"+doc.FileName, doc))
	}
	require.NoError(t, idx.Batch(batch))
	return idx
}

func TestHighlightSearchResults(t *testing.T) {
	t.Parallel()
	idx := highlightTestIndex(t, 20)
	for _, input := range []string{"function", `"function"`} {
		t.Run(input, func(t *testing.T) {
			q, _ := BuildBooleanQueryFromUserInput(input)
			request := CreateSearchRequest(q, 20, nil, nil)
			page, err := idx.Search(request)
			require.NoError(t, err)
			request.Highlight = bleve.NewHighlightWithStyle("html")
			request.Highlight.Fields = HIGHLIGHT_FIELDS
			baseline, err := idx.Search(request)
			require.NoError(t, err)

			require.NoError(t, HighlightSearchResults(idx, q, page))

			assert.Equal(t, baseline.Total, page.Total)
			for i, hit := range page.Hits {
				assert.Equal(t, baseline.Hits[i].ID, hit.ID)
				assert.Equal(t, baseline.Hits[i].Score, hit.Score)
				assert.Equal(t, baseline.Hits[i].Sort, hit.Sort)
				assert.NotContains(t, hit.Fields, FieldCodeContent)
				if i < FULL_TEXT_HIGHLIGHT_LIMIT {
					assert.Equal(t, baseline.Hits[i].Fragments, hit.Fragments)
					highlights := extractHighlights(hit)
					require.NotEmpty(t, highlights)
					assert.Equal(t, input == `"function"`, highlights[0].IsCode)
					assert.Equal(t, "function", highlights[0].HighlightedTerm)
				} else {
					assert.Empty(t, hit.Fragments)
				}
			}
			require.NoError(t, HighlightSearchResults(idx, q, &bleve.SearchResult{}))
		})
	}
}

func BenchmarkSearchHighlighting(b *testing.B) {
	idx := highlightTestIndex(b, 128)
	for _, size := range []int{16, 101} {
		for _, mode := range []string{"full", "optimized"} {
			b.Run(fmt.Sprintf("%s/%d", mode, size), func(b *testing.B) {
				q, _ := BuildBooleanQueryFromUserInput("function")
				request := CreateSearchRequest(q, size, nil, nil)
				if mode == "full" || size <= FULL_TEXT_HIGHLIGHT_LIMIT+1 {
					request.IncludeLocations = mode == "full"
					request.Highlight = bleve.NewHighlightWithStyle("html")
					request.Highlight.Fields = HIGHLIGHT_FIELDS
				}
				b.ReportAllocs()
				b.ResetTimer()
				for b.Loop() {
					page, err := idx.Search(request)
					if err != nil {
						b.Fatal(err)
					}
					if request.Highlight == nil {
						if err := HighlightSearchResults(idx, q, page); err != nil {
							b.Fatal(err)
						}
					}
				}
			})
		}
	}
}
