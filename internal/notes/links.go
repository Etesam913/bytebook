package notes

import (
	"net/url"
	"path"
	"regexp"
	"strings"
)

var (
	// LINK_OR_IMAGE_REGEX matches a markdown link or image, capturing the leading "!" if present.
	LINK_OR_IMAGE_REGEX = regexp.MustCompile(`(!?)\[([^\]]*)\]\(([^)]+)\)`)
	urlSchemeRegex      = regexp.MustCompile(`^[a-zA-Z][a-zA-Z0-9+.-]*:`)
	linkTitleRegex      = regexp.MustCompile(`\s+"[^"]*"\s*$`)
)

func splitPath(p string) []string {
	segments := []string{}
	for _, segment := range strings.Split(p, "/") {
		if segment != "" {
			segments = append(segments, segment)
		}
	}
	return segments
}

// ResolveLinkTarget resolves a markdown link URL written in a note inside noteFolder.
// Returns the decoded notes-relative target, the suffix to re-attach (trailing slash,
// ?query, #fragment, "title"), and false when the URL is external or escapes the notes root.
// For example, ("projects", "../ideas/my%20note.md#intro") returns
// ("ideas/my note.md", "#intro", true), and "https://x.com" returns ("", "", false).
func ResolveLinkTarget(noteFolder, rawURL string) (target string, suffix string, ok bool) {
	rawURL = strings.TrimSpace(rawURL)
	if loc := linkTitleRegex.FindStringIndex(rawURL); loc != nil {
		rawURL, suffix = rawURL[:loc[0]], rawURL[loc[0]:]
	}
	if i := strings.IndexAny(rawURL, "?#"); i != -1 {
		rawURL, suffix = rawURL[:i], rawURL[i:]+suffix
	}

	if rawURL == "" || strings.HasPrefix(rawURL, "/") {
		return "", "", false
	}

	// External links are stored fully percent-encoded, so decode before the scheme check.
	decodedURL := rawURL
	if decoded, err := url.PathUnescape(rawURL); err == nil {
		decodedURL = decoded
	}

	if urlSchemeRegex.MatchString(decodedURL) {
		return "", "", false
	}

	if len(rawURL) > 1 && strings.HasSuffix(rawURL, "/") {
		suffix = "/" + suffix
	}

	segments := strings.Split(rawURL, "/")
	for i, segment := range segments {
		if decoded, err := url.PathUnescape(segment); err == nil {
			segments[i] = decoded
		}
	}

	target = path.Join(noteFolder, strings.Join(segments, "/"))
	if target == "." || target == ".." || strings.HasPrefix(target, "../") {
		return "", "", false
	}
	return target, suffix, true
}

// RelativeLinkURL returns the percent-encoded URL that reaches target from a note
// inside fromFolder. Both arguments are notes-relative.
func RelativeLinkURL(fromFolder, target string) string {
	from, to := splitPath(fromFolder), splitPath(target)
	common := 0
	// Stop before the target's last segment so a file name is never treated as a folder.
	for common < len(from) && common < len(to)-1 && from[common] == to[common] {
		common++
	}

	segments := make([]string, 0, len(from)+len(to))
	for range from[common:] {
		segments = append(segments, "..")
	}
	for _, segment := range to[common:] {
		// Escapes spaces, brackets and parentheses, which would break a markdown link.
		segments = append(segments, url.PathEscape(segment))
	}
	return strings.Join(segments, "/")
}

type LinkRewriteOptions struct {
	Markdown  string
	OldFolder string
	NewFolder string
	Remap     func(target string) string
}

// RewriteLinks re-expresses every internal link and image in markdown for a note that
// was written in oldFolder and now lives in newFolder. Each target goes through remap
// so links to files that moved in the same operation follow them.
// Returns the updated markdown and whether anything changed.
func RewriteLinks(options LinkRewriteOptions) (string, bool) {
	updated := false
	markdown := LINK_OR_IMAGE_REGEX.ReplaceAllStringFunc(options.Markdown, func(match string) string {
		submatches := LINK_OR_IMAGE_REGEX.FindStringSubmatch(match)
		bang, text, rawURL := submatches[1], submatches[2], submatches[3]
		if bang == "" && text == "" {
			return match
		}

		target, suffix, ok := ResolveLinkTarget(options.OldFolder, rawURL)
		if !ok {
			return match
		}

		newURL := RelativeLinkURL(options.NewFolder, options.Remap(target)) + suffix
		if newURL == strings.TrimSpace(rawURL) {
			return match
		}

		updated = true
		return bang + "[" + text + "](" + newURL + ")"
	})

	return markdown, updated
}
