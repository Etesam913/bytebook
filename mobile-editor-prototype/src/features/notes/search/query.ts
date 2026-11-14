import { parseTokens, type SearchToken } from './tokens';

// The desktop search syntax (internal/search/queries.go), built as SQL over FTS5.
export type SearchRow = {
  id: string;
  title: string;
  folderId: string | null;
  editedAt: number;
  // Matching body text with the hits wrapped in <mark>.
  snippet: string | null;
};

type Predicate = {
  sql: string;
  params: string[];
  // The FTS expression of a content term, reused for ranking and snippets.
  match?: string;
};

const ALL: Predicate = { sql: '1', params: [] };
const NONE: Predicate = { sql: '0', params: [] };
const FTS = 'n.pk IN (SELECT rowid FROM notes_fts WHERE notes_fts MATCH ?)';
const TITLE = "n.title LIKE ? ESCAPE '\\'";
const FOLDER = `EXISTS (SELECT 1 FROM folders f
  WHERE f.id = n.folder_id AND f.name LIKE ? ESCAPE '\\')`;
const TAG = `EXISTS (SELECT 1 FROM note_tags t
  WHERE t.note_id = n.id AND t.tag LIKE ? ESCAPE '\\')`;

const SORT_COLUMNS: Record<string, string> = {
  created: 'n.created_at',
  updated: 'n.edited_at',
  size: 'coalesce(length(n.body), 0)',
};

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');
const contains = (value: string) => `%${escapeLike(value)}%`;
const ftsPhrase = (value: string) => `"${value.replaceAll('"', '""')}"`;
// FTS5 only indexes letters and digits, so other text can't match a phrase.
const hasWord = (value: string) => /[\p{L}\p{N}]/u.test(value);

function normalizeQuotes(input: string) {
  return input.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

function extractPrefix(text: string, prefixes: string[]) {
  for (const prefix of prefixes) {
    if (text.startsWith(prefix)) {
      return text.slice(prefix.length).replace(/^"+|"+$/g, '');
    }
  }
  return undefined;
}

// The note title stands in for the desktop file name.
function nameQuery(term: string): Predicate {
  const value = term.trim();
  const slash = value.lastIndexOf('/');
  if (slash < 0) {
    return {
      sql: `(${TITLE} OR ${FOLDER})`,
      params: [contains(value), contains(value)],
    };
  }
  // `folder/name` needs the folder and the title to match their own parts.
  const folder = value.slice(0, slash);
  const title = value.slice(slash + 1);
  if (!folder && !title) return NONE;
  const parts: Predicate[] = [];
  if (folder) parts.push({ sql: FOLDER, params: [contains(folder)] });
  if (title) parts.push({ sql: TITLE, params: [contains(title)] });
  return {
    sql: `(${parts.map((part) => part.sql).join(' AND ')})`,
    params: parts.flatMap((part) => part.params),
  };
}

function contentQuery({ text, isExact }: SearchToken): Predicate {
  if (isExact) {
    if (!hasWord(text)) return NONE;
    const match = ftsPhrase(text);
    return { sql: FTS, params: [match], match };
  }
  const name = nameQuery(text);
  if (!hasWord(text)) return name;
  // A trailing star matches word prefixes, like the desktop n-gram field.
  const match = `${ftsPhrase(text)}*`;
  return {
    sql: `(${FTS} OR ${name.sql})`,
    params: [match, ...name.params],
    match,
  };
}

// Returns undefined for a token that should be ignored.
function tokenQuery(token: SearchToken): Predicate | undefined {
  const name = extractPrefix(token.text, ['file:', 'f:']);
  if (name !== undefined) return name.trim() ? nameQuery(name) : undefined;

  const type = extractPrefix(token.text, ['type:', 't:']);
  if (type !== undefined) {
    // Only notes are stored, so the other desktop types never match.
    return type.trim().toLowerCase() === 'note' ? ALL : NONE;
  }
  if (token.text.startsWith('#')) {
    return { sql: TAG, params: [`${escapeLike(token.text.slice(1).trim())}%`] };
  }
  // Links and code languages aren't indexed on mobile yet.
  if (token.text.startsWith('@')) return NONE;
  if (extractPrefix(token.text, ['lang:', 'l:']) !== undefined) return NONE;

  return contentQuery(token);
}

// `s:updated` or `sort:size_asc`; descending unless the field ends in `_asc`.
function sortClause(text: string) {
  const value = extractPrefix(text.trim().toLowerCase(), ['sort:', 's:']);
  const parts = value?.trim().match(/^(.+?)(?:_(asc|desc))?$/);
  if (!parts) return undefined;
  const [, field, direction = 'desc'] = parts;
  const column = SORT_COLUMNS[field];
  return column && `${column} ${direction.toUpperCase()}, n.id`;
}

type Term = { predicate: Predicate; operator: SearchToken['operator'] };

// Sorts are pulled out, since they order results instead of filtering them.
function readTokens(input: string) {
  let sort: string | undefined;
  const terms: Term[] = [];
  for (const token of parseTokens(normalizeQuotes(input))) {
    const tokenSort = sortClause(token.text);
    const predicate = tokenSort ? undefined : tokenQuery(token);
    // The last sort wins.
    if (tokenSort) sort = tokenSort;
    if (!predicate) continue;
    terms.push({
      predicate: token.isNegated ? negate(predicate) : predicate,
      operator: token.operator,
    });
  }
  return { sort, terms };
}

// A negated term drops its `match`, so it can't rank or highlight results.
function negate({ sql, params }: Predicate): Predicate {
  return { sql: `NOT ${sql}`, params };
}

// Strictly left to right, with no operator precedence.
function joinTerms(terms: Term[]) {
  return terms
    .map((term) => term.predicate)
    .reduce((joined, predicate, index) => ({
      sql: `(${joined.sql} ${terms[index - 1].operator} ${predicate.sql})`,
      params: [...joined.params, ...predicate.params],
    }));
}

const COLUMNS =
  'n.id, n.title, n.folder_id AS folderId, n.edited_at AS editedAt';

// Returns null when the input can't match anything.
export function buildSearch(input: string, limit = 100) {
  const { sort, terms } = readTokens(input);
  if (terms.length === 0) {
    // A sort on its own lists every note.
    if (!sort) return null;
    return {
      sql: `SELECT ${COLUMNS}, NULL AS snippet FROM notes n
        ORDER BY ${sort} LIMIT ?`,
      params: [limit],
    };
  }

  const where = joinTerms(terms);
  const matches = terms.flatMap(({ predicate }) => predicate.match ?? []);
  if (matches.length === 0) {
    return {
      sql: `SELECT ${COLUMNS}, NULL AS snippet FROM notes n
        WHERE ${where.sql}
        ORDER BY ${sort ?? 'n.edited_at DESC, n.id'} LIMIT ?`,
      params: [...where.params, limit],
    };
  }

  // Content terms rank the results and supply the highlighted snippet.
  return {
    // Materialized so the index is read once, not once per note.
    sql: `WITH r AS MATERIALIZED (
        SELECT rowid, bm25(notes_fts, 4.0, 1.0) AS rank,
          snippet(notes_fts, 1, '<mark>', '</mark>', '…', 12) AS snippet
        FROM notes_fts WHERE notes_fts MATCH ?
      )
      SELECT ${COLUMNS}, r.snippet AS snippet
      FROM notes n LEFT JOIN r ON r.rowid = n.pk
      WHERE ${where.sql}
      ORDER BY ${sort ?? 'r.rank IS NULL, r.rank, n.edited_at DESC, n.id'}
      LIMIT ?`,
    params: [matches.join(' OR '), ...where.params, limit],
  };
}
