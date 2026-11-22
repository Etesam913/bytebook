import { describe, expect, test } from 'bun:test';
import {
  conflictCopyPath,
  isNotePath,
  isValidName,
  moveToFolder,
  notePath,
  splitPath,
} from './paths';

describe('note paths', () => {
  test('a root note has no folder', () => {
    expect(splitPath('Welcome.md')).toEqual({
      folderId: null,
      title: 'Welcome',
    });
    expect(notePath({ folderId: null, title: 'Welcome' })).toBe('Welcome.md');
  });

  test('a nested note keeps its whole folder path', () => {
    const path = 'Work/2026/Release notes.md';
    const parts = splitPath(path);
    expect(parts).toEqual({ folderId: 'Work/2026', title: 'Release notes' });
    expect(notePath(parts)).toBe(path);
  });

  test('only visible Markdown files are notes', () => {
    expect(isNotePath('Work/Plan.md')).toBe(true);
    expect(isNotePath('Work/.hidden.md')).toBe(false);
    expect(isNotePath('Work/photo.png')).toBe(false);
    expect(isNotePath('Work.md/photo.png')).toBe(false);
  });

  test('names cannot be empty, hidden, or contain a slash', () => {
    expect(isValidName('Plan')).toBe(true);
    expect(isValidName('')).toBe(false);
    expect(isValidName('.plan')).toBe(false);
    expect(isValidName('a/b')).toBe(false);
  });

  test('moving a folder keeps the path below it', () => {
    expect(
      moveToFolder({ path: 'Work/2026/Plan.md', from: 'Work', to: 'Job' })
    ).toBe('Job/2026/Plan.md');
  });

  test('a conflict copy is named like the desktop one', () => {
    const now = new Date(2026, 10, 22, 15, 4, 5);
    expect(conflictCopyPath('Work/Plan.md', now)).toBe(
      'Work/Plan (conflict 2026-11-22 150405).md'
    );
  });
});
