import '../test/setup';
import { afterEach, describe, expect, it } from 'bun:test';
import {
  isStringArray,
  readStoredJson,
  readStringArrayField,
} from './validation';
import { QueryError } from './query';

const storageKey = 'type-safety-test';
afterEach(() => localStorage.removeItem(storageKey));

describe('readStoredJson', () => {
  it('returns undefined for corrupt stored JSON', () => {
    localStorage.setItem(storageKey, '{broken');

    const value = readStoredJson(storageKey);

    expect(value).toBeUndefined();
  });

  it.each(['null', '{}', '[1]', '["note.md", null]'])(
    'does not accept %s as a stored path list',
    (raw) => {
      localStorage.setItem(storageKey, raw);

      const value = readStoredJson(storageKey);

      expect(isStringArray(value)).toBe(false);
    }
  );

  it('reads a valid stored path list', () => {
    localStorage.setItem(storageKey, '["note.md", "folder/"]');

    const value = readStoredJson(storageKey);

    expect(isStringArray(value)).toBe(true);
    expect(value).toEqual(['note.md', 'folder/']);
  });
});

describe('readStringArrayField', () => {
  it('reads submitted tags and permits an absent list', () => {
    const form = new FormData();
    form.set('add', '["go", "typescript"]');

    const tags = readStringArrayField(form, 'add');

    expect(tags).toEqual(['go', 'typescript']);
    expect(readStringArrayField(form, 'remove')).toEqual([]);
  });

  it.each(['{broken', '{}', '[1]', 'null'])(
    'rejects invalid submitted tags: %s',
    (raw) => {
      const form = new FormData();
      form.set('add', raw);

      expect(() => readStringArrayField(form, 'add')).toThrow(QueryError);
    }
  );

  it('rejects an uploaded file in place of a JSON field', () => {
    const form = new FormData();
    form.set('add', new File(['[]'], 'tags.json'));

    expect(() => readStringArrayField(form, 'add')).toThrow(QueryError);
  });
});
