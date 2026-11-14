import type { SQLiteDatabase } from 'expo-sqlite';
import { SCHEMA, SCHEMA_VERSION } from './schema';
import { seedFolders, seedNotes } from './seed';

export async function migrate(db: SQLiteDatabase) {
  // SQLite ignores foreign keys unless each connection opts in.
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version'
  );
  if ((row?.user_version ?? 0) >= SCHEMA_VERSION) return;
  await db.execAsync("PRAGMA journal_mode = 'wal'");
  await db.withTransactionAsync(async () => {
    await db.execAsync(SCHEMA);
    // Reversed so `ORDER BY pk DESC` lists seed folders in their written order.
    await db.runAsync(
      `INSERT INTO folders (id, name)
       SELECT json_extract(value, '$.id'), json_extract(value, '$.name')
       FROM json_each(?) ORDER BY key DESC`,
      JSON.stringify(seedFolders)
    );
    // One statement, so seeding 10,000 notes is a single native call.
    await db.runAsync(
      `INSERT INTO notes (id, folder_id, title, body, text, created_at, edited_at)
       SELECT json_extract(value, '$.id'), json_extract(value, '$.folderId'),
              json_extract(value, '$.title'), json_extract(value, '$.body'),
              json_extract(value, '$.text'), json_extract(value, '$.editedAt'),
              json_extract(value, '$.editedAt')
       FROM json_each(?)`,
      JSON.stringify(seedNotes())
    );
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
