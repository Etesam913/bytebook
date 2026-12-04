package notes

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestResolveLinkTarget(t *testing.T) {
	tests := []struct {
		name       string
		rawURL     string
		wantTarget string
		wantSuffix string
		wantOK     bool
	}{
		{name: "parent folder", rawURL: "../ideas/b.md", wantTarget: "ideas/b.md", wantOK: true},
		{name: "same folder", rawURL: "b.md", wantTarget: "projects/b.md", wantOK: true},
		{name: "dot segment", rawURL: "./b.md", wantTarget: "projects/b.md", wantOK: true},
		{name: "encoded segment with fragment", rawURL: "my%20note.md#intro", wantTarget: "projects/my note.md", wantSuffix: "#intro", wantOK: true},
		{name: "encoded parentheses", rawURL: "doc%20%281%29.md", wantTarget: "projects/doc (1).md", wantOK: true},
		{name: "query string", rawURL: "img.png?v=1", wantTarget: "projects/img.png", wantSuffix: "?v=1", wantOK: true},
		{name: "link title", rawURL: `b.md "Title"`, wantTarget: "projects/b.md", wantSuffix: ` "Title"`, wantOK: true},
		{name: "folder link keeps trailing slash", rawURL: "../ideas/", wantTarget: "ideas", wantSuffix: "/", wantOK: true},
		{name: "surrounding whitespace", rawURL: "  b.md ", wantTarget: "projects/b.md", wantOK: true},
		{name: "external url", rawURL: "https://x.com"},
		{name: "percent-encoded external url", rawURL: "https%3A%2F%2Fx.com"},
		{name: "mailto", rawURL: "mailto:a@b.c"},
		{name: "fragment only", rawURL: "#top"},
		{name: "root-relative path", rawURL: "/notes/ideas/b.md"},
		{name: "protocol-relative url", rawURL: "//cdn.x.com/a.png"},
		{name: "escapes the notes root", rawURL: "../../x.md"},
		{name: "resolves to the notes root", rawURL: ".."},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			target, suffix, ok := ResolveLinkTarget("projects", tt.rawURL)
			assert.Equal(t, tt.wantOK, ok)
			assert.Equal(t, tt.wantTarget, target)
			assert.Equal(t, tt.wantSuffix, suffix)
		})
	}

	t.Run("note in the notes root", func(t *testing.T) {
		target, _, ok := ResolveLinkTarget("", "ideas/b.md")
		assert.True(t, ok)
		assert.Equal(t, "ideas/b.md", target)
	})
}

func TestRelativeLinkURL(t *testing.T) {
	tests := []struct {
		name       string
		fromFolder string
		target     string
		want       string
	}{
		{name: "sibling folder", fromFolder: "projects", target: "ideas/b.md", want: "../ideas/b.md"},
		{name: "same folder", fromFolder: "projects", target: "projects/b.md", want: "b.md"},
		{name: "from the notes root", fromFolder: "", target: "ideas/my note.md", want: "ideas/my%20note.md"},
		{name: "shared parent", fromFolder: "a/b", target: "a/c/d.md", want: "../c/d.md"},
		{name: "child folder", fromFolder: "a", target: "a/b/c.md", want: "b/c.md"},
		{name: "up to the notes root", fromFolder: "a/b", target: "c.md", want: "../../c.md"},
		{name: "parentheses are escaped", fromFolder: "", target: "doc (1).md", want: "doc%20%281%29.md"},
		{name: "file named like its folder", fromFolder: "a", target: "a", want: "../a"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, RelativeLinkURL(tt.fromFolder, tt.target))
		})
	}
}

func TestRelativeLinkURLRoundTrip(t *testing.T) {
	target, _, ok := ResolveLinkTarget("a/b", RelativeLinkURL("a/b", "c/my note (1).md"))
	assert.True(t, ok)
	assert.Equal(t, "c/my note (1).md", target)
}

func TestRewriteLinks(t *testing.T) {
	identity := func(target string) string { return target }

	t.Run("re-relativizes links when the note moves", func(t *testing.T) {
		markdown, changed := RewriteLinks(LinkRewriteOptions{
			Markdown:  "See [b](../ideas/b.md).",
			OldFolder: "projects",
			NewFolder: "archive/2024",
			Remap:     identity,
		})
		assert.True(t, changed)
		assert.Equal(t, "See [b](../../ideas/b.md).", markdown)
	})

	t.Run("follows a remapped target", func(t *testing.T) {
		remap := func(target string) string {
			if target == "ideas/b.md" {
				return "ideas/c.md"
			}
			return target
		}

		markdown, changed := RewriteLinks(LinkRewriteOptions{
			Markdown:  "[b](../ideas/b.md) [d](../ideas/d.md)",
			OldFolder: "projects",
			NewFolder: "projects",
			Remap:     remap,
		})
		assert.True(t, changed)
		assert.Equal(t, "[b](../ideas/c.md) [d](../ideas/d.md)", markdown)
	})

	t.Run("rewrites images and keeps their alt text", func(t *testing.T) {
		markdown, changed := RewriteLinks(LinkRewriteOptions{
			Markdown:  "![a?width=10](img.png)",
			OldFolder: "projects",
			NewFolder: "projects/sub",
			Remap:     identity,
		})
		assert.True(t, changed)
		assert.Equal(t, "![a?width=10](../img.png)", markdown)
	})

	t.Run("keeps fragments", func(t *testing.T) {
		markdown, changed := RewriteLinks(LinkRewriteOptions{
			Markdown:  "[b](b.md#intro)",
			OldFolder: "projects",
			NewFolder: "",
			Remap:     identity,
		})
		assert.True(t, changed)
		assert.Equal(t, "[b](projects/b.md#intro)", markdown)
	})

	t.Run("leaves external and root-relative links alone", func(t *testing.T) {
		original := "[x](https://x.com) [y](https%3A%2F%2Fy.com) [old](/notes/ideas/b.md)"
		markdown, changed := RewriteLinks(LinkRewriteOptions{
			Markdown:  original,
			OldFolder: "projects",
			NewFolder: "archive",
			Remap:     identity,
		})
		assert.False(t, changed)
		assert.Equal(t, original, markdown)
	})

	t.Run("reports no change when nothing moves", func(t *testing.T) {
		original := "[b](../ideas/b.md) ![i](img%20one.png)"
		markdown, changed := RewriteLinks(LinkRewriteOptions{
			Markdown:  original,
			OldFolder: "projects",
			NewFolder: "projects",
			Remap:     identity,
		})
		assert.False(t, changed)
		assert.Equal(t, original, markdown)
	})
}
