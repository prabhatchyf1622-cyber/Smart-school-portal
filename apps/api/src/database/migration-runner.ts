import fs from 'node:fs';
import path from 'node:path';
import { DatabaseService } from './database.service';

export function resolveMigrationsDir(): string {
  const candidates = [
    path.resolve(__dirname, '../../migrations'),
    path.resolve(process.cwd(), 'migrations'),
    path.resolve(process.cwd(), 'apps/api/migrations')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Unable to locate PostgreSQL migrations directory');
}

export async function runMigrationsUp(db: DatabaseService): Promise<string[]> {
  const dir = resolveMigrationsDir();
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql'))
    .sort();

  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const appliedRes = await db.query<{ version: string }>('SELECT version FROM schema_migrations');
  const applied = new Set(appliedRes.rows.map((r) => r.version));
  const newlyApplied: string[] = [];

  for (const file of files) {
    const version = file.replace(/\.sql$/, '');
    if (applied.has(version)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING', [
        version
      ]);
    });
    newlyApplied.push(version);
  }

  return newlyApplied;
}

export async function runMigrationsDown(db: DatabaseService): Promise<string[]> {
  const dir = resolveMigrationsDir();
  const checkTable = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'schema_migrations'
     ) AS exists`
  );
  if (!checkTable.rows[0]?.exists) {
    return [];
  }

  const appliedRes = await db.query<{ version: string }>(
    'SELECT version FROM schema_migrations ORDER BY version DESC'
  );
  const rolledBack: string[] = [];

  for (const row of appliedRes.rows) {
    const downFile = path.join(dir, `${row.version}.down.sql`);
    if (!fs.existsSync(downFile)) {
      throw new Error(`Missing down migration script for ${row.version}`);
    }
    const sql = fs.readFileSync(downFile, 'utf8');
    await db.exec(sql);
    rolledBack.push(row.version);
  }

  return rolledBack;
}
