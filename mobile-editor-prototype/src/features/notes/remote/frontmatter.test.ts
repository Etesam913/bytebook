import { describe, expect, test } from 'bun:test';
import { readTags, splitFrontmatter, writeTags } from './frontmatter';

const NOTE = `---
createdDate: 2026-01-02T03:04:05Z
tags:
  - work
  - dev
pinnedNote: true
---
# Title

Body text.
`;

describe('splitFrontmatter', () => {
  test('a note without frontmatter is all body', () => {
    expect(splitFrontmatter('# Title\n')).toEqual({
      frontmatter: '',
      body: '# Title\n',
    });
  });

  test('the two parts join back into the note', () => {
    const { frontmatter, body } = splitFrontmatter(NOTE);
    expect(body).toBe('# Title\n\nBody text.\n');
    expect(frontmatter + body).toBe(NOTE);
  });

  test('a rule in the body is not frontmatter', () => {
    expect(splitFrontmatter('Text\n\n---\n\nMore\n').frontmatter).toBe('');
  });
});

describe('readTags', () => {
  test('no frontmatter has no tags', () => {
    expect(readTags('# Title\n')).toEqual([]);
  });

  test('a block list', () => {
    expect(readTags(NOTE)).toEqual(['work', 'dev']);
  });

  test('the deeper indent the desktop YAML writer uses', () => {
    expect(readTags('---\ntags:\n    - a\n    - b\n---\n')).toEqual(['a', 'b']);
  });

  test('an inline list and a single value', () => {
    expect(readTags('---\ntags: [a, "b c"]\n---\n')).toEqual(['a', 'b c']);
    expect(readTags('---\ntags: solo\n---\n')).toEqual(['solo']);
  });
});

describe('writeTags', () => {
  test('replaces the tags and keeps the other lines', () => {
    const next = writeTags(NOTE, ['home']);
    expect(readTags(next)).toEqual(['home']);
    expect(next).toContain('createdDate: 2026-01-02T03:04:05Z\n');
    expect(next).toContain('pinnedNote: true\n');
    expect(splitFrontmatter(next).body).toBe('# Title\n\nBody text.\n');
  });

  test('no tags removes the entry', () => {
    const next = writeTags(NOTE, []);
    expect(next).not.toContain('tags:');
    expect(next).toContain('pinnedNote: true\n');
  });

  test('removing the only entry removes the block', () => {
    expect(writeTags('---\ntags:\n  - a\n---\n# Title\n', [])).toBe(
      '# Title\n'
    );
  });

  test('adds a block to a note that has none', () => {
    expect(writeTags('# Title\n', ['a'])).toBe(
      '---\ntags:\n  - a\n---\n\n# Title\n'
    );
  });

  test('a tag YAML would misread is quoted and reads back the same', () => {
    const next = writeTags('# Title\n', ['a: b', '#hash']);
    expect(next).toContain('  - "a: b"\n');
    expect(readTags(next)).toEqual(['a: b', '#hash']);
  });
});
