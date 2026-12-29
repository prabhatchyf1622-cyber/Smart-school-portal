import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { runMigrationsUp } from '../database/migration-runner';
import { AccessScopeService } from '../common/access-scope.service';
import { AuditService } from '../modules/audit/audit.service';
import { DashboardReportsService } from '../modules/dashboard-reports.service';
import { DEMO_IDS } from '../modules/demo/seed.service';

async function main() {
  const action = process.argv[2] ?? 'create';
  const argRef = process.argv[3];
  const config = loadConfig();
  const db = new DatabaseService(config);
  const audit = new AuditService(db);
  const scope = new AccessScopeService(db);
  const svc = new DashboardReportsService(db, scope, audit);

  try {
    await runMigrationsUp(db);
    const fakeAuth = {
      userId: DEMO_IDS.USER_DIRECTOR,
      schoolId: DEMO_IDS.SCHOOL,
      sessionId: 'cli-backup',
      role: 'DIRECTOR' as const,
      displayName: 'CLI Governance',
      email: 'director@horizon.demo.invalid'
    };

    if (action === 'create') {
      const ev = await svc.createLogicalSnapshotBackup(fakeAuth, 'cli-backup-create');
      console.info(JSON.stringify(ev));
    } else if (action === 'verify') {
      if (!argRef) {
        throw new Error('Usage: tsx src/cli/backup.ts verify <backup_reference>');
      }
      const res = await svc.verifyBackupChecksum(fakeAuth, argRef, 'cli-backup-verify');
      console.info(JSON.stringify(res));
      if (!res.valid) process.exit(1);
    } else {
      throw new Error(`Unknown backup action: ${action}`);
    }
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
