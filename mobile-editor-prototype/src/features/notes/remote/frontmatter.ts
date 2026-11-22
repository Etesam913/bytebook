// Same match as FRONTMATTER_REGEX in internal/notes/markdown.go.
const FRONTMATTER = /^---[\s\S]*?---\s*/;

// The editor only sees `body`; `frontmatter` is re-attached unchanged on save.
export function splitFrontmatter(markdown: string) {
  const frontmatter = markdown.match(FRONTMATTER)?.[0] ?? '';
  return { frontmatter, body: markdown.slice(frontmatter.length) };
}

function unquote(value: string) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"')) {
    try {
      return String(JSON.parse(trimmed));
    } catch {
      return trimmed;
    }
  }
  return trimmed.replace(/^'(.*)'$/, '$1');
}

// Reads `tags:` as a block list, an inline list, or a single value.
export function readTags(markdown: string) {
  const lines = splitFrontmatter(markdown).frontmatter.split('\n');
  const start = lines.findIndex((line) => line.startsWith('tags:'));
  if (start < 0) return [];
  const inline = lines[start].slice('tags:'.length).trim();
  if (inline.startsWith('[')) {
    return inline.slice(1, -1).split(',').map(unquote).filter(Boolean);
  }
  if (inline) return [unquote(inline)];
  const tags: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const item = line.match(/^\s*-\s+(.*)$/);
    if (!item) break;
    tags.push(unquote(item[1]));
  }
  return tags;
}

// Quoted only when YAML would misread the plain form.
const yamlTag = (tag: string) =>
  /^[\p{L}\p{N}][\p{L}\p{N} _./-]*$/u.test(tag) ? tag : JSON.stringify(tag);

// Replaces the `tags:` entry and leaves every other frontmatter line as it was.
export function writeTags(markdown: string, tags: string[]) {
  const { frontmatter, body } = splitFrontmatter(markdown);
  const kept: string[] = [];
  let inTags = false;
  // Drops the delimiters and the old tags entry with its list items.
  for (const line of frontmatter.trim().split('\n')) {
    if (line.trim() === '---' || line === '') continue;
    if (line.startsWith('tags:')) {
      inTags = true;
      continue;
    }
    if (inTags && /^\s*-\s+/.test(line)) continue;
    inTags = false;
    kept.push(line);
  }
  if (tags.length > 0) {
    kept.push('tags:', ...tags.map((tag) => `  - ${yamlTag(tag)}`));
  }
  if (kept.length === 0) return body;
  // A new block gets the blank line the desktop puts after it.
  return `---\n${kept.join('\n')}\n---\n${frontmatter ? '' : '\n'}${body}`;
}
