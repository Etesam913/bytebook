type LexicalJson = { type?: string; text?: string; children?: LexicalJson[] };

const INLINE = new Set(['link', 'autolink']);

// Plain text of a serialised editor state, one line per block, for the FTS index.
export function extractText(body: string | undefined) {
  if (!body) return '';
  const lines: string[] = [];
  let line = '';
  const flush = () => {
    if (line.trim()) lines.push(line.trim());
    line = '';
  };
  function walk(node: LexicalJson) {
    if (typeof node.text === 'string') line += node.text;
    else if (node.type === 'linebreak') flush();
    for (const child of node.children ?? []) walk(child);
    // Every non-inline element ends a line.
    if (node.children && !INLINE.has(node.type ?? '')) flush();
  }
  walk(JSON.parse(body).root);
  return lines.join('\n');
}
