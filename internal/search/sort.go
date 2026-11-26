package search

const (
	UserSortFieldCreated = "created"
	UserSortFieldUpdated = "updated"
	UserSortFieldSize    = "size"
)

const (
	SortDirectionAsc  = "asc"
	SortDirectionDesc = "desc"
)

type SearchSortOption struct {
	Field     string
	Direction string
}

// Index field each user-facing sort field orders by.
var sortIndexFields = map[string]string{
	UserSortFieldCreated: FieldCreatedDate,
	UserSortFieldUpdated: FieldLastUpdated,
	UserSortFieldSize:    FieldSize,
}

func isValidUserSortField(field string) bool {
	_, ok := sortIndexFields[field]
	return ok
}

// ToBleveSortFields returns the Bleve sort order for the option, with the document ID as tiebreaker.
// The field is assumed valid; extractSortPrefix rejects unknown ones.
func (s SearchSortOption) ToBleveSortFields() []string {
	prefix := "-"
	if s.Direction == SortDirectionAsc {
		prefix = "+"
	}

	return []string{prefix + sortIndexFields[s.Field], "_id"}
}
