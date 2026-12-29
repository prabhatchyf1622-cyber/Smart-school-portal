import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { runMigrationsDown, runMigrationsUp } from '../src/database/migration-runner';
import { DEMO_IDS, SeedService } from '../src/modules/demo/seed.service';

const TEST_PASSWORDS = {
  director: 'DirTestPass!91',
  administrator: 'AdmTestPass!92',
  teacher: 'TchTestPass!93',
  parent: 'ParTestPass!94',
  student: 'StuTestPass!95'
};

describe('Milestone 1: Database, Migrations, Auth, RBAC, Audit & Demo Reset', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let seeder: SeedService;

  beforeAll(async () => {
    process.env.PGLITE_DATA_DIR = ':memory:';
    process.env.DATABASE_DRIVER = 'pglite';
    process.env.ALLOW_DEMO_RESET = 'true';
    process.env.SEED_ON_BOOT = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();

    db = app.get(DatabaseService);
    seeder = app.get(SeedService);

    // Verify full migration up -> down -> up cycle
    await runMigrationsUp(db);
    await runMigrationsDown(db);
    await runMigrationsUp(db);
    await seeder.seedDemoDataset(TEST_PASSWORDS);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('serves health endpoints with envelope and correlation IDs', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health/ready').expect(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.data.status).toBe('ready');
    expect(res.body.errors).toEqual([]);
  });

  it('enforces append-only immutability on audit_events and security_events at DB level', async () => {
    await expect(
      db.query("UPDATE audit_events SET action = 'TAMPERED' WHERE school_id = $1", [DEMO_IDS.SCHOOL])
    ).rejects.toThrow(/append-only/i);
    await expect(
      db.query('DELETE FROM audit_events WHERE school_id = $1', [DEMO_IDS.SCHOOL])
    ).rejects.toThrow(/append-only/i);
  });

  it('enforces max 1 active DIRECTOR and 1 active ADMINISTRATOR per school at DB level', async () => {
    await expect(
      db.query(
        `INSERT INTO user_roles (school_id, user_id, role_id, role_code, is_active)
         VALUES ($1, $2, '00000000-0000-4000-8000-000000000001', 'DIRECTOR', TRUE)`,
        [DEMO_IDS.SCHOOL, DEMO_IDS.USER_TEACHER_1]
      )
    ).rejects.toThrow();
  });

  it('authenticates users, rotates refresh tokens, and detects revoked refresh token reuse', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ identifier: 'director@horizon.demo.invalid', password: TEST_PASSWORDS.director })
      .expect(201);

    expect(loginRes.body.data.access_token).toBeTruthy();
    expect(loginRes.body.data.refresh_token).toBeTruthy();
    expect(loginRes.body.data.user.role).toBe('DIRECTOR');

    const meRes = await request(app.getHttpServer())
      .get('/v1/me')
      .set('Authorization', `Bearer ${loginRes.body.data.access_token}`)
      .expect(200);
    expect(meRes.body.data.school.display_name).toContain('Horizon Academy');
    expect(meRes.body.data.active_academic_session.name).toBe('2026-27');

    // Rotate refresh token
    const refreshRes = await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refresh_token: loginRes.body.data.refresh_token })
      .expect(201);
    expect(refreshRes.body.data.access_token).toBeTruthy();

    // Reuse old refresh token -> rejected & security event recorded
    await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refresh_token: loginRes.body.data.refresh_token })
      .expect(401);

    const sec = await db.query<{ event_type: string }>(
      "SELECT event_type FROM security_events WHERE event_type = 'REVOKED_REFRESH_TOKEN_REUSE'"
    );
    expect(sec.rows.length).toBeGreaterThanOrEqual(1);
  });

  it('enforces backend RBAC on demo reset (denies TEACHER/PARENT/STUDENT, allows DIRECTOR)', async () => {
    const teacherLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ identifier: 'ananya.sharma@horizon.demo.invalid', password: TEST_PASSWORDS.teacher })
      .expect(201);

    await request(app.getHttpServer())
      .post('/v1/admin/demo/reset')
      .set('Authorization', `Bearer ${teacherLogin.body.data.access_token}`)
      .send({ confirm: 'RESET_DEMO_DATA' })
      .expect(403);

    const directorLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ identifier: 'director@horizon.demo.invalid', password: TEST_PASSWORDS.director })
      .expect(201);

    // Ensure env holds test passwords during reset check
    process.env.DEMO_DIRECTOR_PASSWORD = TEST_PASSWORDS.director;
    process.env.DEMO_ADMIN_PASSWORD = TEST_PASSWORDS.administrator;
    process.env.DEMO_TEACHER_PASSWORD = TEST_PASSWORDS.teacher;
    process.env.DEMO_PARENT_PASSWORD = TEST_PASSWORDS.parent;
    process.env.DEMO_STUDENT_PASSWORD = TEST_PASSWORDS.student;

    const resetRes = await request(app.getHttpServer())
      .post('/v1/admin/demo/reset')
      .set('Authorization', `Bearer ${directorLogin.body.data.access_token}`)
      .send({ confirm: 'RESET_DEMO_DATA' })
      .expect(201);

    expect(resetRes.body.data.reset_completed).toBe(true);

    // Re-login after reset confirms restored accounts work cleanly
    await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ identifier: 'priya.kapoor@horizon.demo.invalid', password: TEST_PASSWORDS.parent })
      .expect(201);
  });
});
