import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { runMigrationsUp } from '../database/migration-runner';
import { AuditService } from '../modules/audit/audit.service';
import { SeedService } from '../modules/demo/seed.service';

async function main() {
  const config = loadConfig();
  const db = new DatabaseService(config);
  const audit = new AuditService(db);
  const seeder = new SeedService(db, audit);

  try {
    await runMigrationsUp(db);
    const res = await seeder.seedIfEmpty();
    if (!res) {
      console.info('Database already seeded; skipping initial seed.');
      return;
    }
    // Write local-only gitignored presenter notes so no credentials ever enter tracked source code
    const notesPath = path.resolve(process.cwd(), '../../PRESENTER_NOTES.local.md');
    const lines = [
      '# Local Exhibition Presenter Notes (GITIGNORED - DO NOT COMMIT)',
      '',
      `Generated at: ${new Date().toISOString()}`,
      'School: Horizon Academy (Exhibition Demo)',
      '',
      '| Role | Email | Password |',
      '| --- | --- | --- |',
      ...res.credentials.map((c) => `| ${c.role} | ${c.email} | \`${c.password}\` |`)
    ];
    fs.writeFileSync(notesPath, lines.join('\n'), 'utf8');
    console.info(`Seeded fictional school ${res.school_id}. Presenter credentials written to gitignored PRESENTER_NOTES.local.md`);
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
