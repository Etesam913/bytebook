// Ported from the desktop editor so both apps read and write the same Markdown.

export function encodeLinkUrl(url: string) {
  return encodeURIComponent(url).replace(/\(/g, '%28').replace(/\)/g, '%29');
}

export function encodeLinkAltText(text: string) {
  return text.replace(/\[/g, '%30').replace(/\]/g, '%31');
}

export function decodeLinkAltText(text: string) {
  return text.replace(/%30/g, '[').replace(/%31/g, ']');
}

export function unescapeUnderscore(input: string) {
  return input.replace(/\\_/g, '_');
}

export function escapeFileContentForMarkdown(content: string) {
  return encodeLinkAltText(content.replace(/\\/g, '\\\\')).replace(
    /([()])/g,
    '\\$1'
  );
}

export function unescapeFileContentFromMarkdown(escaped: string) {
  return decodeLinkAltText(escaped.replace(/\\\\/g, '\\')).replace(
    /\\([()])/g,
    '$1'
  );
}

// Malformed percent-encoding (e.g. a literal `%`) is kept as-is instead of throwing.
export function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function getQueryParamValue(value: string, name: string) {
  const query = value.match(/\?.*$/);
  return query ? new URLSearchParams(query[0].slice(1)).get(name) : null;
}

export function addQueryParam({
  value,
  name,
  paramValue,
}: {
  value: string;
  name: string;
  paramValue: string;
}) {
  const query = value.match(/\?.*$/);
  if (!query) return `${value}?${name}=${paramValue}`;
  const params = new URLSearchParams(query[0].slice(1));
  params.set(name, paramValue);
  return value.replace(/\?.*$/, `?${params.toString()}`);
}

export function removeQueryParam(value: string, name: string) {
  const query = value.match(/\?.*$/);
  if (!query) return value;
  const params = new URLSearchParams(query[0].slice(1));
  params.delete(name);
  const rest = params.toString();
  return value.replace(/\?.*$/, rest ? `?${rest}` : '');
}
