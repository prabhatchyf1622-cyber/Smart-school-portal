import { DEMO_IDS, SeedService } from '../modules/demo/seed.service';
import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { runMigrationsUp } from '../database/migration-runner';
import { AuditService } from '../modules/audit/audit.service';

async function main() {
  const config = loadConfig();
  const db = new DatabaseService(config);
  const audit = new AuditService(db);
  const seeder = new SeedService(db, audit);

  try {
    await runMigrationsUp(db);
    await seeder.resetDemoData(DEMO_IDS.USER_DIRECTOR, 'DIRECTOR', 'cli-reset');
    console.info('Exhibition demo dataset reset cleanly.');
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
