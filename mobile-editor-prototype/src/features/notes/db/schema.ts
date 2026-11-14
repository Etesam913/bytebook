export const DATABASE_NAME = 'bytebook.db';
export const SCHEMA_VERSION = 1;

// `pk` is an explicit rowid so VACUUM can't renumber rows under the FTS index.
export const SCHEMA = `
CREATE TABLE folders (
  pk INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);
CREATE TABLE notes (
  pk INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  folder_id TEXT REFERENCES folders (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  text TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  edited_at INTEGER NOT NULL
);
CREATE INDEX notes_folder ON notes (folder_id, edited_at DESC);
CREATE TABLE note_tags (
  note_id TEXT NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (note_id, tag)
) WITHOUT ROWID;
CREATE INDEX note_tags_tag ON note_tags (tag);
CREATE VIRTUAL TABLE notes_fts USING fts5(
  title, text, content='notes', content_rowid='pk',
  tokenize='unicode61', prefix='3 4 5'
);
CREATE TRIGGER notes_ai AFTER INSERT ON notes BEGIN
  INSERT INTO notes_fts (rowid, title, text) VALUES (new.pk, new.title, new.text);
END;
CREATE TRIGGER notes_ad AFTER DELETE ON notes BEGIN
  INSERT INTO notes_fts (notes_fts, rowid, title, text)
  VALUES ('delete', old.pk, old.title, old.text);
END;
CREATE TRIGGER notes_au AFTER UPDATE OF title, text ON notes BEGIN
  INSERT INTO notes_fts (notes_fts, rowid, title, text)
  VALUES ('delete', old.pk, old.title, old.text);
  INSERT INTO notes_fts (rowid, title, text) VALUES (new.pk, new.title, new.text);
END;
`;
