import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

// 1. Verify B4 Assignment Management is NOT granted to ADMINISTRATOR
const rolesFile = path.join(ROOT, 'packages/contracts/src/roles.ts');
if (fs.existsSync(rolesFile)) {
  const content = fs.readFileSync(rolesFile, 'utf8');
  const adminMatch = content.match(/const ADMINISTRATOR_PERMISSIONS:\s*PermissionCode\[\]\s*=\s*\[([\s\S]*?)\];/);
  if (adminMatch && adminMatch[1].includes('ASSIGNMENT_TEACHER_MANAGE')) {
    errors.push('Ownership violation: ADMINISTRATOR_PERMISSIONS must not include ASSIGNMENT_TEACHER_MANAGE (B4 excluded)');
  }
}

// 2. Verify Principal, Accountant, DEO are NOT separate login role codes
if (fs.existsSync(rolesFile)) {
  const content = fs.readFileSync(rolesFile, 'utf8');
  for (const forbiddenRole of ["'PRINCIPAL'", "'ACCOUNTANT'", "'DEO'"]) {
    if (content.includes(forbiddenRole)) {
      errors.push(`Terminology/Role violation: ${forbiddenRole} must not exist as a separate login role`);
    }
  }
}

// 3. Verify authoritative schema prevents duplicate owners (check single timetable table & class_register linking homework)
const schemaFile = path.join(ROOT, 'apps/api/migrations/001_initial_schema.sql');
if (fs.existsSync(schemaFile)) {
  const sql = fs.readFileSync(schemaFile, 'utf8');
  if (!sql.includes('homework_id UUID REFERENCES homework(id)')) {
    errors.push('Ownership violation: class_register_entries must reference homework(id) instead of duplicating homework');
  }
  if (!sql.includes('idx_singleton_director_admin_per_school')) {
    errors.push('Role cardinality violation: missing singleton DIRECTOR/ADMINISTRATOR constraint');
  }
  if (!sql.includes('trg_audit_events_immutable')) {
    errors.push('Audit violation: missing immutability trigger on audit_events');
  }
}

if (errors.length > 0) {
  console.error('Ownership & Duplication Audit FAILED:', errors);
  process.exit(1);
}

console.info('Ownership & Duplication Audit PASSED.');
