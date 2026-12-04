import { describe, expect, it } from 'bun:test';
import { isPointInsideElement, parseFileTreeDropPayload } from './drop';

describe('parseFileTreeDropPayload', () => {
  it('decodes a single file url into a tree path', () => {
    expect(
      parseFileTreeDropPayload('wails:/notes/My%20Notes/pic%20one.png')
    ).toEqual(['My Notes/pic one.png']);
  });

  it('keeps the trailing slash that marks folders', () => {
    expect(parseFileTreeDropPayload('wails:/notes/My%20Notes/')).toEqual([
      'My Notes/',
    ]);
  });

  it('splits comma-joined multi-selections', () => {
    expect(
      parseFileTreeDropPayload('wails:/notes/a/note.md, wails:/notes/b/')
    ).toEqual(['a/note.md', 'b/']);
  });

  it('ignores entries that are not wails urls', () => {
    expect(
      parseFileTreeDropPayload('https://example.com,wails:/notes/a/note.md')
    ).toEqual(['a/note.md']);
  });

  it('returns nothing for empty or root-only payloads', () => {
    expect(parseFileTreeDropPayload('')).toEqual([]);
    expect(parseFileTreeDropPayload('wails:/notes/')).toEqual([]);
  });
});

describe('isPointInsideElement', () => {
  const element = document.createElement('div');
  element.getBoundingClientRect = () =>
    ({ left: 10, top: 20, right: 110, bottom: 220 }) as DOMRect;

  it('is true for points within (and on) the bounds', () => {
    expect(isPointInsideElement({ element, x: 50, y: 100 })).toBe(true);
    expect(isPointInsideElement({ element, x: 10, y: 220 })).toBe(true);
  });

  it('is false for points outside the bounds', () => {
    expect(isPointInsideElement({ element, x: 9, y: 100 })).toBe(false);
    expect(isPointInsideElement({ element, x: 50, y: 221 })).toBe(false);
  });
});
