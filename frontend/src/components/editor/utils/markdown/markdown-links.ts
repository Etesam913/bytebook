// Internal links use the "wails:" scheme.
export function isInternalLink(url: string) {
  return url.startsWith('wails:');
}

export function escapeQuotes(str: string): string {
  return str.replace(/"/g, '\\"').replace(/'/g, "\\'");
}

export function unescapeQuotes(str: string): string {
  return str.replace(/\\(["'])/g, '$1');
}

// encodeURIComponent leaves parentheses alone, and they would end a Markdown link.
export function encodeLinkUrl(url: string): string {
  return encodeURIComponent(url).replace(/\(/g, '%28').replace(/\)/g, '%29');
}

// Square brackets would end the [text] part of a link: [ becomes %30 and ] becomes %31.
export function encodeLinkAltText(text: string): string {
  return text.replace(/\[/g, '%30').replace(/\]/g, '%31');
}

export function decodeLinkAltText(encodedText: string): string {
  return encodedText.replace(/%30/g, '[').replace(/%31/g, ']');
}

// Makes file content safe inside [text](url). Backslashes go first so the
// escapes added afterwards are not escaped again.
export function escapeFileContentForMarkdown(content: string): string {
  let escaped = content.replace(/\\/g, '\\\\');
  escaped = encodeLinkAltText(escaped);
  escaped = escaped.replace(/([()])/g, '\\$1');
  return escaped;
}

export function unescapeUnderscore(input: string): string {
  return input.replace(/\\_/g, '_');
}

// Reverses escapeFileContentForMarkdown.
export function unescapeFileContentFromMarkdown(escaped: string): string {
  let unescaped = escaped.replace(/\\\\/g, '\\');
  unescaped = decodeLinkAltText(unescaped);
  unescaped = unescaped.replace(/\\([()])/g, '$1');
  return unescaped;
}
