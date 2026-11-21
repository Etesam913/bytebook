import { describe, expect, it } from 'bun:test';
import {
  notesUrlToPath,
  relativeLinkUrl,
  resolveLinkPath,
} from './relative-links';

describe('resolveLinkPath', () => {
  const cases: [string, string, { path: string; suffix: string } | null][] = [
    ['projects', 'b.md', { path: 'projects/b.md', suffix: '' }],
    ['projects', './b.md', { path: 'projects/b.md', suffix: '' }],
    ['projects', '../ideas/b.md', { path: 'ideas/b.md', suffix: '' }],
    ['a/b', '../../c/d.md', { path: 'c/d.md', suffix: '' }],
    ['', 'ideas/b.md', { path: 'ideas/b.md', suffix: '' }],
    [
      'projects',
      '../ideas/my%20note.md#intro',
      { path: 'ideas/my note.md', suffix: '#intro' },
    ],
    ['projects', '../ideas/', { path: 'ideas', suffix: '/' }],
    [
      'projects',
      'doc%20%281%29.md',
      { path: 'projects/doc (1).md', suffix: '' },
    ],
    ['projects', 'a@b.md', { path: 'projects/a@b.md', suffix: '' }],
    ['projects', '100%.md', { path: 'projects/100%.md', suffix: '' }],
    ['projects', '../../b.md', null],
    ['projects', '..', null],
    ['projects', '/notes/ideas/b.md', null],
    ['projects', 'https://x.com', null],
    ['projects', 'https%3A%2F%2Fx.com', null],
    ['projects', 'mailto:a@b.com', null],
    ['projects', '#intro', null],
    ['projects', '', null],
  ];

  for (const [noteFolder, url, expected] of cases) {
    it(`resolves "${url}" from "${noteFolder}"`, () => {
      expect(resolveLinkPath(noteFolder, url)).toEqual(expected);
    });
  }
});

describe('notesUrlToPath', () => {
  it('returns the path of an in-memory notes URL', () => {
    expect(notesUrlToPath('/notes/ideas/my%20note.md#intro')).toEqual({
      path: 'ideas/my note.md',
      suffix: '#intro',
    });
    expect(notesUrlToPath('/notes/ideas/')).toEqual({
      path: 'ideas',
      suffix: '/',
    });
  });

  it('returns null for other URLs', () => {
    expect(notesUrlToPath('https://x.com')).toBeNull();
    expect(notesUrlToPath('/x.png')).toBeNull();
  });
});

describe('relativeLinkUrl', () => {
  const cases: [string, string, string][] = [
    ['projects', 'projects/b.md', 'b.md'],
    ['projects', 'ideas/b.md', '../ideas/b.md'],
    ['a/b', 'a/c/d.md', '../c/d.md'],
    ['a/b', 'e.md', '../../e.md'],
    ['', 'ideas/b.md', 'ideas/b.md'],
    ['projects', 'projects/sub/b.md', 'sub/b.md'],
    // A folder is never mistaken for a prefix of a same-named file.
    ['a', 'a', '../a'],
    ['projects', 'ideas/my note (1).md', '../ideas/my%20note%20%281%29.md'],
  ];

  for (const [noteFolder, path, expected] of cases) {
    it(`reaches "${path}" from "${noteFolder}"`, () => {
      expect(relativeLinkUrl(noteFolder, path)).toBe(expected);
    });
  }

  it('round-trips through resolveLinkPath', () => {
    const url = relativeLinkUrl('a/b', 'c/my note.md');

    expect(resolveLinkPath('a/b', url)?.path).toBe('c/my note.md');
  });
});
