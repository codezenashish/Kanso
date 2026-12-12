import { Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { probeDocumentId } from './editor-protocol';

const databaseName = 'kanso-v01-probe.db';

async function withProbeDatabase<T>(operation: (database: SQLiteDatabase) => Promise<T>) {
  const directory = decodeURIComponent(Paths.cache.uri.replace(/^file:\/\//, ''));
  const database = await openDatabaseAsync(databaseName, { useNewConnection: true }, directory);
  try {
    await database.execAsync(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS probe_documents (id TEXT PRIMARY KEY NOT NULL);
      CREATE TABLE IF NOT EXISTS probe_bodies (
        document_id TEXT PRIMARY KEY NOT NULL REFERENCES probe_documents(id),
        content TEXT NOT NULL
      );
    `);
    return await operation(database);
  } finally {
    await database.closeAsync();
  }
}

export function readProbeText() {
  return withProbeDatabase(async (database) => {
    const row = await database.getFirstAsync<{ content: string }>(
      'SELECT content FROM probe_bodies WHERE document_id = ?', probeDocumentId,
    );
    return row?.content ?? null;
  });
}

export async function commitAndReopenProbe(content: string) {
  await withProbeDatabase(async (database) => {
    try {
      await database.runAsync(
        'INSERT INTO probe_bodies (document_id, content) VALUES (?, ?)', 'missing-parent', '',
      );
      throw new Error('SQLite accepted an orphaned row.');
    } catch (error) {
      if (!(error instanceof Error) || !/FOREIGN KEY constraint failed/i.test(error.message)) throw error;
    }

    await database.withTransactionAsync(async () => {
      await database.runAsync('INSERT OR IGNORE INTO probe_documents (id) VALUES (?)', probeDocumentId);
      await database.runAsync(
        `INSERT INTO probe_bodies (document_id, content) VALUES (?, ?)
         ON CONFLICT(document_id) DO UPDATE SET content = excluded.content`,
        probeDocumentId,
        content,
      );
    });
  });
  if (await readProbeText() !== content) throw new Error('Reopened text differs from the saved text.');
}
