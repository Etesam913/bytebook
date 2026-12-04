package search

import "strings"

// operator represents the type of boolean operation between search tokens
type operator int

const (
	OpAND operator = iota // Default operator
	OpOR
)

// searchToken represents a parsed search token with metadata
type searchToken struct {
	Text      string
	IsExact   bool     // true if the token was in quotes for exact matching
	IsNegated bool     // true if the token was prefixed with "-" for exclusion
	operator  operator // The operator to use with the next token (AND/OR)
}

// appendToken adds a new token to the token list or updates the operator of the previous token.
// If the token is a boolean operator (AND/OR) and not quoted, it updates the previous token's operator.
// Otherwise, it appends a new token with the default AND operator.
// Empty strings are only allowed for quoted tokens (e.g. "").
func appendToken(tokens []searchToken, token searchToken) []searchToken {
	// Only skip empty strings for non-quoted tokens
	if token.Text == "" && !token.IsExact {
		return tokens
	}

	// Only check for operators if the token is not quoted
	if !token.IsExact {
		upperText := strings.ToUpper(token.Text)
		if upperText == "AND" || upperText == "&&" || upperText == "OR" || upperText == "||" {
			// Update the operator of the previous token if it exists
			if len(tokens) > 0 {
				if upperText == "OR" || upperText == "||" {
					tokens[len(tokens)-1].operator = OpOR
				} else {
					tokens[len(tokens)-1].operator = OpAND
				}
			}

			return tokens
		}
	}

	// Default operator is AND
	token.operator = OpAND
	return append(tokens, token)
}

// parseTokens splits the input string into a slice of searchToken,
// handling quoted phrases as exact matches and unquoted words as fuzzy tokens.
// Quoted phrases (enclosed in double quotes) are treated as exact matches (IsExact=true).
// Unquoted words are split by spaces and treated as non-exact (IsExact=false).
// Special characters like parentheses are preserved within tokens.
// Supports AND/OR operators between terms:
// Example: input `"foo bar" AND baz` yields: [{foo bar true AND}, {baz false AND}]
// Example: input `term1 OR term2` yields: [{term1 false OR}, {term2 false AND}]
// Example: input `func()` yields: [{func() false AND}]
func parseTokens(input string) []searchToken {
	tokens := []searchToken{}
	curToken := strings.Builder{}
	inQuotes := false
	negated := false

	for _, char := range input {
		if char == '"' {
			inQuotes = !inQuotes
			// end of quotes
			if !inQuotes {
				tokens = appendToken(tokens, searchToken{Text: curToken.String(), IsExact: true, IsNegated: negated})
				curToken.Reset()
				negated = false
			}
		} else {
			if inQuotes {
				curToken.WriteRune(char)
			} else {
				if char == ' ' {
					// Only append non-empty tokens
					tokens = appendToken(tokens, searchToken{Text: curToken.String(), IsNegated: negated})
					curToken.Reset()
					negated = false
				} else if char == '-' && curToken.Len() == 0 && !negated {
					// Leading '-' on a new token means negation
					negated = true
				} else {
					curToken.WriteRune(char)
				}
			}
		}
	}

	// Append the last token if not empty and not in quotes
	if curToken.Len() > 0 && !inQuotes {
		tokens = appendToken(tokens, searchToken{Text: curToken.String(), IsNegated: negated})
	}

	return tokens
}
