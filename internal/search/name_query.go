package search

import (
	"context"
	"math"
	"regexp"
	"strings"

	"github.com/blevesearch/bleve/v2/mapping"
	"github.com/blevesearch/bleve/v2/search"
	"github.com/blevesearch/bleve/v2/search/searcher"
	index "github.com/blevesearch/bleve_index_api"
)

// Up to this many matching names, one Bleve searcher per name is cheaper than reading every document's name.
const maxNameSearchers = 128

// Boosts that rank names starting with the query above names merely containing it.
const (
	nameSubstringBoost = 1.0
	namePrefixBoost    = 5.0
)

// onlyDocumentsKey carries document IDs in a search context when name queries need to check no others.
type onlyDocumentsKey struct{}

var nameWildcards = strings.NewReplacer(`\*`, ".*", `\?`, ".")

// nameQuery matches a single-token field by prefix or substring, where * and ? are wildcards.
// Bleve's wildcard and prefix queries open a searcher per matching term, and nearly every
// file name is its own term, so a common letter would open thousands.
type nameQuery struct {
	field, value string
	pattern      *regexp.Regexp
}

func newNameQuery(field, value string) *nameQuery {
	pattern := regexp.MustCompile(nameWildcards.Replace(regexp.QuoteMeta(value)))
	return &nameQuery{field: field, value: value, pattern: pattern}
}

// match reports whether a name matches, and whether it does so by prefix.
func (q *nameQuery) match(name string) (matched, prefix bool) {
	if strings.HasPrefix(name, q.value) {
		return true, true
	}
	// As in Bleve, wildcards do not cross a newline.
	return !strings.Contains(name, "\n") && q.pattern.MatchString(name), false
}

// matchingNames returns every indexed name that matches, and the subset matching by prefix.
func (q *nameQuery) matchingNames(reader index.IndexReader) (names, prefixed []string, err error) {
	var dict index.FieldDict
	if regexpReader, ok := reader.(index.IndexReaderRegexp); ok {
		dict, err = regexpReader.FieldDictRegexp(q.field, "(?s).*"+q.pattern.String()+".*")
	} else {
		dict, err = reader.FieldDict(q.field)
	}
	if err != nil {
		return nil, nil, err
	}
	defer dict.Close()

	for {
		entry, err := dict.Next()
		if err != nil || entry == nil {
			return names, prefixed, err
		}
		matched, prefix := q.match(entry.Term)
		if matched {
			names = append(names, entry.Term)
		}
		if prefix {
			prefixed = append(prefixed, entry.Term)
		}
	}
}

func (q *nameQuery) Searcher(ctx context.Context, reader index.IndexReader, _ mapping.IndexMapping, options search.SearcherOptions) (search.Searcher, error) {
	if ids, ok := ctx.Value(onlyDocumentsKey{}).([]string); ok {
		docs, err := searcher.NewDocIDSearcher(ctx, reader, ids, 1, options)
		if err != nil {
			return nil, err
		}
		return q.scan(ctx, reader, docs, 1, 1)
	}

	names, prefixed, err := q.matchingNames(reader)
	if err != nil {
		return nil, err
	}

	if len(names) <= maxNameSearchers {
		substring, err := searcher.NewMultiTermSearcher(ctx, reader, names, q.field, nameSubstringBoost, options, true)
		if err != nil {
			return nil, err
		}
		prefix, err := searcher.NewMultiTermSearcher(ctx, reader, prefixed, q.field, namePrefixBoost, options, true)
		if err != nil {
			_ = substring.Close()
			return nil, err
		}
		return searcher.NewDisjunctionSearcher(ctx, reader, []search.Searcher{substring, prefix}, 0, options)
	}

	docs, err := searcher.NewMatchAllSearcher(ctx, reader, 1, options)
	if err != nil {
		return nil, err
	}
	// Score every name as Bleve scores one used by a single file, so broad matches keep their
	// weight relative to content matches: boost * idf^2 / names, halved without a prefix match.
	idf := 1 + math.Log(float64(docs.Count())/2)
	substringScore := nameSubstringBoost * idf * idf / float64(len(names))
	prefixScore := namePrefixBoost * idf * idf / float64(max(1, len(prefixed)))
	return q.scan(ctx, reader, docs, substringScore/2, substringScore+prefixScore)
}

// scan keeps the documents whose name matches, reading names from doc values.
func (q *nameQuery) scan(ctx context.Context, reader index.IndexReader, docs search.Searcher, substringScore, prefixScore float64) (search.Searcher, error) {
	values, err := reader.DocValueReader([]string{q.field})
	if err != nil {
		_ = docs.Close()
		return nil, err
	}
	scan := &nameScan{}
	var matched, prefix bool
	visit := func(_ string, name []byte) { matched, prefix = q.match(string(name)) }

	scan.Searcher = searcher.NewFilteringSearcher(ctx, docs, func(_ *search.SearchContext, doc *search.DocumentMatch) bool {
		matched, prefix = false, false
		if err := values.VisitDocValues(doc.IndexInternalID, visit); err != nil {
			scan.err = err
			return true
		}
		if prefix {
			doc.Score *= prefixScore
		} else {
			doc.Score *= substringScore
		}
		return matched
	})
	return scan, nil
}

// nameScan reports a failed doc value read, which Bleve's filter callback cannot return.
type nameScan struct {
	search.Searcher
	err error
}

func (s *nameScan) Next(ctx *search.SearchContext) (*search.DocumentMatch, error) {
	doc, err := s.Searcher.Next(ctx)
	if s.err != nil {
		return nil, s.err
	}
	return doc, err
}

func (s *nameScan) Advance(ctx *search.SearchContext, id index.IndexInternalID) (*search.DocumentMatch, error) {
	doc, err := s.Searcher.Advance(ctx, id)
	if s.err != nil {
		return nil, s.err
	}
	return doc, err
}
