import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { SCHEMA } from '../db/schema';
import { buildSearch, type SearchRow } from './query';

const db = new Database(':memory:');
db.exec('PRAGMA foreign_keys = ON');
db.exec(SCHEMA);
db.exec(`
  INSERT INTO folders (id, name) VALUES ('work', 'Work'), ('personal', 'Personal');
  INSERT INTO notes (id, folder_id, title, body, text, created_at, edited_at) VALUES
    ('redis', 'work', 'Redis', 'a much longer body',
      'cache invalidation' || char(10) || 'Additional Redis notes.', 1, 30),
    ('alpha', 'work', 'Alpha', 'short', 'cache invalidation', 2, 20),
    ('other', 'personal', 'Other', 'medium body', 'unrelated content', 3, 10),
    ('kernel', NULL, 'Kernel launcher 42', 'body', 'the launcher is 100% done_deal', 4, 40);
  INSERT INTO note_tags (note_id, tag) VALUES
    ('redis', 'work'), ('alpha', 'work'), ('other', 'Dev');
`);

function search(input: string) {
  const query = buildSearch(input);
  if (!query) return [];
  return db
    .query<SearchRow, (string | number)[]>(query.sql)
    .all(...query.params);
}
const ids = (input: string) => search(input).map((row) => row.id);

describe('content terms', () => {
  test('nothing typed has no results', () => {
    expect(buildSearch('')).toBeNull();
    expect(buildSearch('   ')).toBeNull();
  });

  test('a term matches word prefixes in the body', () => {
    expect(ids('invalid').sort()).toEqual(['alpha', 'redis']);
  });

  test('a term matches the title, ranked above body-only matches', () => {
    expect(ids('launch')).toEqual(['kernel']);
    expect(ids('redis')).toEqual(['redis']);
  });

  test('a term matches inside a title or folder name', () => {
    expect(ids('lph')).toEqual(['alpha']);
    expect(ids('person')).toEqual(['other']);
  });

  test('digits are searchable', () => {
    expect(ids('42')).toEqual(['kernel']);
  });

  test('a phrase needs adjacent whole words', () => {
    expect(ids('"cache invalidation"').sort()).toEqual(['alpha', 'redis']);
    expect(ids('"invalidation cache"')).toEqual([]);
    expect(ids('"cache invalid"')).toEqual([]);
  });

  test('curly quotes work like straight ones', () => {
    expect(ids('“Additional Redis”')).toEqual(['redis']);
  });

  test('punctuation and LIKE wildcards are literal', () => {
    expect(ids('%')).toEqual([]);
    expect(ids('_')).toEqual([]);
    expect(ids('"')).toEqual([]);
    expect(ids('""')).toEqual([]);
    expect(ids('done_deal')).toEqual(['kernel']);
    expect(ids(`it's "quo""ted" (x) *`)).toEqual([]);
  });

  test('matches carry a highlighted snippet', () => {
    expect(search('addit')[0].snippet).toContain('<mark>Additional</mark>');
    expect(search('f:redis')[0].snippet).toBeNull();
  });
});

describe('operators', () => {
  test('terms are joined with AND by default', () => {
    expect(ids('cache additional')).toEqual(['redis']);
  });

  test('OR', () => {
    expect(ids('unrelated OR launcher').sort()).toEqual(['kernel', 'other']);
  });

  test('operators group left to right', () => {
    // (unrelated OR cache) AND redis
    expect(ids('unrelated OR cache AND redis')).toEqual(['redis']);
    // (redis AND cache) OR unrelated
    expect(ids('redis AND cache OR unrelated').sort()).toEqual([
      'other',
      'redis',
    ]);
  });

  test('negation', () => {
    expect(ids('cache -additional')).toEqual(['alpha']);
    expect(ids('-cache').sort()).toEqual(['kernel', 'other']);
    expect(ids('-"cache invalidation" -f:kernel')).toEqual(['other']);
  });
});

describe('prefixes', () => {
  test('f: matches titles and folder names, ignoring case', () => {
    expect(ids('f:REDIS')).toEqual(['redis']);
    expect(ids('file:work').sort()).toEqual(['alpha', 'redis']);
    expect(ids('f:missing')).toEqual([]);
  });

  test('f: with a slash matches the folder and the title', () => {
    expect(ids('f:work/alp')).toEqual(['alpha']);
    expect(ids('f:personal/alp')).toEqual([]);
    expect(ids('f:work/').sort()).toEqual(['alpha', 'redis']);
    expect(ids('f:/')).toEqual([]);
  });

  test('an empty f: is ignored', () => {
    expect(buildSearch('f:')).toBeNull();
    expect(ids('f: redis')).toEqual(['redis']);
  });

  test('a quoted f: value', () => {
    expect(ids('f:"kernel launcher"')).toEqual(['kernel']);
  });

  test('#tag is a case-insensitive prefix match', () => {
    expect(ids('#work').sort()).toEqual(['alpha', 'redis']);
    expect(ids('#WO').sort()).toEqual(['alpha', 'redis']);
    expect(ids('#de')).toEqual(['other']);
    expect(ids('#ork')).toEqual([]);
    expect(ids('-#work').sort()).toEqual(['kernel', 'other']);
  });

  test('type, link and language filters', () => {
    expect(ids('#work AND type:note sort:size_asc')).toEqual([
      'alpha',
      'redis',
    ]);
    expect(ids('t:folder')).toEqual([]);
    expect(ids('t:attachment')).toEqual([]);
    expect(ids('@work/redis')).toEqual([]);
    expect(ids('lang:python')).toEqual([]);
  });

  test('a phrase combined with f:', () => {
    expect(ids('"cache invalidation" AND f:redis')).toEqual(['redis']);
  });
});

describe('sorting', () => {
  test('a sort on its own lists every note', () => {
    expect(ids('s:created')).toEqual(['kernel', 'other', 'alpha', 'redis']);
    expect(ids('sort:created_asc')).toEqual([
      'redis',
      'alpha',
      'other',
      'kernel',
    ]);
    expect(ids('s:updated')).toEqual(['kernel', 'redis', 'alpha', 'other']);
  });

  test('size sorts by body length', () => {
    expect(ids('#work sort:size_desc')).toEqual(['redis', 'alpha']);
  });

  test('the last sort wins and an unknown field is a plain term', () => {
    expect(ids('#work s:size_asc s:size_desc')).toEqual(['redis', 'alpha']);
    expect(ids('s:bogus')).toEqual([]);
  });

  test('without a sort, non-content matches are newest first', () => {
    expect(ids('#work')).toEqual(['redis', 'alpha']);
  });
});

describe('schema', () => {
  test('edits and deletes keep the index and tags in step', () => {
    db.exec(`UPDATE notes SET text = 'rewritten entirely' WHERE id = 'other'`);
    expect(ids('unrelated')).toEqual([]);
    expect(ids('rewrit')).toEqual(['other']);

    db.exec(`DELETE FROM notes WHERE id = 'other'`);
    expect(ids('rewrit')).toEqual([]);
    expect(ids('#de')).toEqual([]);

    // Deleting a folder takes its notes, their tags and index rows with it.
    db.exec(`DELETE FROM folders WHERE id = 'work'`);
    expect(ids('cache')).toEqual([]);
    expect(db.query('SELECT count(*) AS count FROM note_tags').get()).toEqual({
      count: 0,
    });
    expect(ids('s:created')).toEqual(['kernel']);
  });
});
