package search

import (
	"fmt"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/blevesearch/bleve/v2"
	"github.com/blevesearch/bleve/v2/search/query"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// bleveNameQuery is the plain Bleve equivalent of nameQuery, used as the reference.
func bleveNameQuery(field, value string) query.Query {
	wildcard := bleve.NewWildcardQuery("*" + value + "*")
	wildcard.SetField(field)
	wildcard.SetBoost(nameSubstringBoost)
	prefix := bleve.NewPrefixQuery(value)
	prefix.SetField(field)
	prefix.SetBoost(namePrefixBoost)
	return bleve.NewDisjunctionQuery(wildcard, prefix)
}

// nameTestIndex holds more uniquely named files than maxNameSearchers, spread over
// several batches, with some of them deleted and renamed afterwards.
func nameTestIndex(t *testing.T) bleve.Index {
	t.Helper()
	index := createTempIndex(t, t.TempDir())
	stems := []string{"Meeting", "it's here note", "Résumé note", "a+b (c)", "q?x", "star*x", "日本語 ノート", "back\\slash note", "[x] note", "new\nline"}
	folders := []string{"", "Work", "work/sub dir", "Ünï"}
	add := func(batch *bleve.Batch, id string, i int) {
		name := fmt.Sprintf("%s %03d.md", stems[i%len(stems)], i)
		body := "plain text"
		if i%7 == 0 {
			body = "the meeting covered one note"
		}
		require.NoError(t, batch.Index(id, createNoteBleveDocument(body, folders[i%len(folders)], name)))
	}

	for start := 0; start < 400; start += 100 {
		batch := index.NewBatch()
		for i := start; i < start+100; i++ {
			add(batch, fmt.Sprintf("%03d", i), i)
		}
		require.NoError(t, index.Batch(batch))
	}

	batch := index.NewBatch()
	for i := 0; i < 400; i += 9 {
		batch.Delete(fmt.Sprintf("%03d", i))
	}
	for i := 1; i < 400; i += 9 {
		add(batch, fmt.Sprintf("%03d", i), i+1000)
	}
	require.NoError(t, index.Batch(batch))
	return index
}

func searchIDs(t *testing.T, index bleve.Index, q query.Query, score string) []string {
	t.Helper()
	request := bleve.NewSearchRequestOptions(q, 1000, 0, false)
	request.SortBy([]string{"-_score", "_id"})
	request.Score = score
	result, err := index.Search(request)
	require.NoError(t, err)
	ids := make([]string, 0, len(result.Hits))
	for _, hit := range result.Hits {
		ids = append(ids, hit.ID)
	}
	return ids
}

func TestNameQueryMatchesLikeBleve(t *testing.T) {
	t.Parallel()
	index := nameTestIndex(t)

	values := []string{
		"m", "e", ".md", "md", "meeting", "meeting 1", "it's", "é", "résumé", "日", "ノート", "0", "10", "101",
		"?", "*", "q?x", "m*1", "star*", "+", "(", "[x]", "\\", "new", "line", "w", "work", "work/", "sub", "ü", "none",
	}
	var broad, narrow int
	for _, field := range []string{FieldFileName, FieldFolder} {
		for _, value := range values {
			expected := searchIDs(t, index, bleveNameQuery(field, value), "")
			assert.ElementsMatch(t, expected, searchIDs(t, index, newNameQuery(field, value), ""), "%s %q", field, value)
			assert.ElementsMatch(t, expected, searchIDs(t, index, newNameQuery(field, value), "none"), "%s %q unscored", field, value)
			if len(expected) > maxNameSearchers {
				broad++
			} else if len(expected) > 0 {
				narrow++
			}
		}
	}
	assert.Greater(t, broad, 3)
	assert.Greater(t, narrow, 3)
}

func TestNameQueryMatchesEveryNameWhenEmpty(t *testing.T) {
	t.Parallel()
	index := nameTestIndex(t)

	count, err := index.DocCount()
	require.NoError(t, err)

	assert.Len(t, searchIDs(t, index, newNameQuery(FieldFileName, ""), ""), int(count))
}

func TestNameQueryRanking(t *testing.T) {
	t.Parallel()

	t.Run("unique names rank as in Bleve next to content matches", func(t *testing.T) {
		index := nameTestIndex(t)
		withContent := func(name query.Query, value string) query.Query {
			return bleve.NewDisjunctionQuery(createMatchQuery(FieldTextContent, value, 2), name)
		}

		for _, value := range []string{"m", "note", "a", "meeting"} {
			expected := searchIDs(t, index, withContent(bleveNameQuery(FieldFileName, value), value), "")
			actual := searchIDs(t, index, withContent(newNameQuery(FieldFileName, value), value), "")
			assert.Equal(t, expected, actual, "%q", value)
		}
	})

	t.Run("prefix outranks substring when many names match", func(t *testing.T) {
		index := createTempIndex(t, t.TempDir())
		batch := index.NewBatch()
		for i := range 2 * maxNameSearchers {
			name := fmt.Sprintf("a plan %d", i)
			if i%2 == 1 {
				name = fmt.Sprintf("plan %d", i)
			}
			require.NoError(t, batch.Index(name, createNoteBleveDocument("", "", name)))
		}
		require.NoError(t, index.Batch(batch))

		ids := searchIDs(t, index, newNameQuery(FieldFileName, "plan"), "")

		require.Len(t, ids, 2*maxNameSearchers)
		firstSubstring := slices.IndexFunc(ids, func(id string) bool { return strings.HasPrefix(id, "a ") })
		assert.Equal(t, maxNameSearchers, firstSubstring)
	})
}

func TestHighlightSearchResultsWithManyMatchingNames(t *testing.T) {
	t.Parallel()
	index := nameTestIndex(t)

	for _, input := range []string{"meeting", "m meeting", "meeting -résumé", "f:m meeting", "work/m OR meeting", "-f:résumé meeting"} {
		q, _ := BuildBooleanQueryFromUserInput(input)
		request := CreateSearchRequest(q, FULL_TEXT_HIGHLIGHT_LIMIT, nil)
		page, err := index.Search(request)
		require.NoError(t, err)
		require.NotEmpty(t, page.Hits, input)

		request.Highlight = bleve.NewHighlightWithStyle("html")
		request.Highlight.Fields = HIGHLIGHT_FIELDS
		expected, err := index.Search(request)
		require.NoError(t, err)
		require.NoError(t, HighlightSearchResults(index, q, page))

		var snippets int
		for i, hit := range page.Hits {
			assert.Equal(t, expected.Hits[i].ID, hit.ID)
			assert.Equal(t, expected.Hits[i].Fragments[FieldTextContent], hit.Fragments[FieldTextContent], input)
			snippets += len(hit.Fragments[FieldTextContent])
		}
		assert.Positive(t, snippets, input)
	}
}

func TestNameQueryIsReusableWhileIndexChanges(t *testing.T) {
	t.Parallel()
	index := nameTestIndex(t)
	q := newNameQuery(FieldFileName, "e")
	var wg sync.WaitGroup

	for range 4 {
		wg.Go(func() {
			for range 20 {
				_, err := index.Search(bleve.NewSearchRequest(q))
				assert.NoError(t, err)
			}
		})
	}
	for i := range 20 {
		require.NoError(t, index.Delete(fmt.Sprintf("%03d", i)))
	}
	wg.Wait()

	assert.ElementsMatch(t, searchIDs(t, index, bleveNameQuery(FieldFileName, "e"), ""), searchIDs(t, index, q, ""))
}
