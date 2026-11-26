import '@/test/setup';
import { afterEach, describe, it, expect, spyOn } from 'bun:test';
import {
  disableBackspaceNavigation,
  getNavigationTargetForDeletedPaths,
  ROUTE_PATTERNS,
  routeUrls,
} from './routes';

describe('ROUTE_PATTERNS', () => {
  it('defines correct route pattern constants', () => {
    expect(ROUTE_PATTERNS.ROOT).toBe('/');
    expect(ROUTE_PATTERNS.NOTES).toBe('/notes/*');
    expect(ROUTE_PATTERNS.CATCH_ALL).toBe('*');
    expect(ROUTE_PATTERNS.NOT_FOUND_FALLBACK).toBe('/404');
  });
});

describe('routeUrls', () => {
  describe('notFoundFallback', () => {
    it('returns 404 route', () => {
      expect(routeUrls.notFoundFallback()).toBe('/404');
    });
  });
});

describe('getNavigationTargetForDeletedPaths', () => {
  it.each([
    {
      currentRoutePath: 'a/b/note.md',
      paths: ['a/b/note.md'],
      includeDescendants: false,
      expected: '/notes/a/b',
    },
    {
      currentRoutePath: 'a/b/note.md',
      paths: ['a/b', 'a'],
      includeDescendants: true,
      expected: '/',
    },
    {
      currentRoutePath: 'a/b/',
      paths: ['a/b/'],
      includeDescendants: true,
      expected: '/notes/a',
    },
    {
      currentRoutePath: 'note.md',
      paths: ['note.md'],
      includeDescendants: false,
      expected: '/',
    },
    {
      currentRoutePath: 'ab/note.md',
      paths: ['a'],
      includeDescendants: true,
      expected: null,
    },
    {
      currentRoutePath: 'a/note.md',
      paths: ['a'],
      includeDescendants: false,
      expected: null,
    },
    {
      currentRoutePath: 'a/note.md',
      paths: [''],
      includeDescendants: true,
      expected: null,
    },
    {
      currentRoutePath: null,
      paths: ['a'],
      includeDescendants: true,
      expected: null,
    },
  ])(
    'resolves $currentRoutePath with deletions $paths to $expected',
    ({ expected, ...input }) => {
      const target = getNavigationTargetForDeletedPaths(input);

      expect(target).toBe(expected);
    }
  );
});

describe('disableBackspaceNavigation', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('prevents navigating back when focus is outside editable fields', () => {
    disableBackspaceNavigation();

    const event = new KeyboardEvent('keydown', { key: 'Backspace' });
    const preventDefaultSpy = spyOn(event, 'preventDefault');

    document.dispatchEvent(event);

    expect(preventDefaultSpy).toHaveBeenCalled();
  });

  it('lets editable elements handle backspace normally', () => {
    disableBackspaceNavigation();

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    const event = new KeyboardEvent('keydown', { key: 'Backspace' });
    const preventDefaultSpy = spyOn(event, 'preventDefault');

    document.dispatchEvent(event);

    expect(preventDefaultSpy).not.toHaveBeenCalled();
  });

  it('lets inputs inside shadow DOM handle backspace normally', () => {
    disableBackspaceNavigation();

    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const input = document.createElement('input');
    shadowRoot.appendChild(input);
    input.focus();

    const event = new KeyboardEvent('keydown', { key: 'Backspace' });
    const preventDefaultSpy = spyOn(event, 'preventDefault');

    document.dispatchEvent(event);

    expect(preventDefaultSpy).not.toHaveBeenCalled();
  });
});
