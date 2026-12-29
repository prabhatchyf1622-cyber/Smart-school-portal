import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { runMigrationsDown, runMigrationsUp } from '../database/migration-runner';

async function main() {
  const action = process.argv[2] ?? 'up';
  const config = loadConfig();
  const db = new DatabaseService(config);

  try {
    if (action === 'up') {
      const applied = await runMigrationsUp(db);
      console.info(JSON.stringify({ action: 'up', applied }));
    } else if (action === 'down') {
      const rolledBack = await runMigrationsDown(db);
      console.info(JSON.stringify({ action: 'down', rolledBack }));
    } else if (action === 'verify') {
      const firstUp = await runMigrationsUp(db);
      const down = await runMigrationsDown(db);
      const secondUp = await runMigrationsUp(db);
      console.info(JSON.stringify({ action: 'verify', firstUp, down, secondUp }));
    } else {
      throw new Error(`Unknown migrate action: ${action}`);
    }
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
