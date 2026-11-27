import { safeDecodeURIComponent } from '@utils/path';
import { encodeLinkUrl } from './markdown-links';

const SCHEME_REGEX = /^[a-z][a-z\d+.-]*:/i;
// In-memory link and file URLs are /notes/<path>, matching the app route.
const NOTES_URL_PREFIX = '/notes/';

/*
 * Resolves a markdown link URL written in a note inside noteFolder to a decoded
 * notes-root path. Returns null for external URLs and paths that leave the root.
 * Example:
 * resolveLinkPath('projects', '../ideas/my%20note.md#intro'); // returns { path: 'ideas/my note.md', suffix: '#intro' }
 */
export function resolveLinkPath(
  noteFolder: string,
  url: string
): { path: string; suffix: string } | null {
  const hashIndex = url.indexOf('#');
  const pathPart = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex);

  // External links are stored fully percent-encoded, so decode before the scheme check.
  if (
    !pathPart ||
    pathPart.startsWith('/') ||
    SCHEME_REGEX.test(safeDecodeURIComponent(pathPart))
  ) {
    return null;
  }

  const segments = [
    ...noteFolder.split('/'),
    ...pathPart.split('/').map(safeDecodeURIComponent),
  ];

  const resolved: string[] = [];
  for (const segment of segments) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (resolved.length === 0) return null;
      resolved.pop();
    } else {
      resolved.push(segment);
    }
  }
  if (resolved.length === 0) return null;

  // Folder links keep their trailing slash.
  const trailingSlash = pathPart.endsWith('/') ? '/' : '';
  return { path: resolved.join('/'), suffix: trailingSlash + hash };
}

/* Returns the notes-root path of an in-memory /notes/<path> URL, or null if it is not one. */
export function notesUrlToPath(url: string) {
  return url.startsWith(NOTES_URL_PREFIX)
    ? resolveLinkPath('', url.slice(NOTES_URL_PREFIX.length))
    : null;
}

/*
 * Returns the percent-encoded URL that reaches a notes-root path from a note inside noteFolder.
 * Example:
 * relativeLinkUrl('projects', 'ideas/my note.md'); // returns '../ideas/my%20note.md'
 */
export function relativeLinkUrl(noteFolder: string, path: string): string {
  const from = noteFolder.split('/').filter(Boolean);
  const to = path.split('/').filter(Boolean);

  let common = 0;
  // Stop before the last segment so a file name is never treated as a folder.
  while (
    common < from.length &&
    common < to.length - 1 &&
    from[common] === to[common]
  ) {
    common++;
  }

  return [
    ...from.slice(common).map(() => '..'),
    ...to.slice(common).map(encodeLinkUrl),
  ].join('/');
}
