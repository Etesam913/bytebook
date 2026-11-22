// Note paths as the desktop writes them: `folder/sub/Title.md`, or `Title.md` at the root.
const EXTENSION = '.md';

// Mirrors isNote in internal/cloudsync/reconcile.go: a visible Markdown file.
export function isNotePath(path: string) {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return name.endsWith(EXTENSION) && !name.startsWith('.');
}

export function splitPath(path: string) {
  const slash = path.lastIndexOf('/');
  return {
    folderId: slash < 0 ? null : path.slice(0, slash),
    title: path.slice(slash + 1, -EXTENSION.length),
  };
}

export function notePath({
  folderId,
  title,
}: {
  folderId: string | null;
  title: string;
}) {
  return `${folderId === null ? '' : `${folderId}/`}${title}${EXTENSION}`;
}

// A name becomes a file or folder name on the desktop.
export function isValidName(name: string) {
  return name !== '' && !name.includes('/') && !name.startsWith('.');
}

// Moves a path from one folder prefix to another, keeping what is below it.
export function moveToFolder({
  path,
  from,
  to,
}: {
  path: string;
  from: string;
  to: string;
}) {
  return `${to}${path.slice(from.length)}`;
}

// Same naming as keepBoth in reconcile.go: `Title (conflict 2026-11-22 150405).md`.
export function conflictCopyPath(path: string, now: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${path.slice(0, -EXTENSION.length)} (conflict ${stamp})${EXTENSION}`;
}
