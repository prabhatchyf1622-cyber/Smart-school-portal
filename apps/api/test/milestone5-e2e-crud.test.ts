import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { runMigrationsUp } from '../src/database/migration-runner';
import { SeedService } from '../src/modules/demo/seed.service';

const PW = {
  director: 'DirPassM5!1',
  administrator: 'AdmPassM5!2',
  teacher: 'TchPassM5!3',
  parent: 'ParPassM5!4',
  student: 'StuPassM5!5'
};

describe('Milestone 5: End-to-End CRUD, Edit, Archive, Timetable Draft Delete, Roles Matrix & Restore Request', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let tempUploadDir = '';
  let directorToken = '';
  let adminToken = '';
  let teacherToken = '';

  async function loginAs(email: string, password: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ identifier: email, password })
      .expect(201);
    return res.body.data.access_token as string;
  }

  beforeAll(async () => {
    tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-school-m5-uploads-'));
    process.env.PGLITE_DATA_DIR = ':memory:';
    process.env.DATABASE_DRIVER = 'pglite';
    process.env.SEED_ON_BOOT = 'false';
    process.env.FILE_STORAGE_DIR = tempUploadDir;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.listen(0);

    db = app.get(DatabaseService);
    await runMigrationsUp(db);
    await app.get(SeedService).seedDemoDataset(PW);

    directorToken = await loginAs('director@horizon.demo.invalid', PW.director);
    adminToken = await loginAs('admin@horizon.demo.invalid', PW.administrator);
    teacherToken = await loginAs('ananya.sharma@horizon.demo.invalid', PW.teacher);
  });

  afterAll(async () => {
    if (app) await app.close();
    if (tempUploadDir && fs.existsSync(tempUploadDir)) {
      fs.rmSync(tempUploadDir, { recursive: true, force: true });
    }
  });

  it('returns authoritative role permission matrix with B4 excluded from Administrator', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/users/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const roles = res.body.data as Array<{
      role_code: string;
      singleton_per_school: boolean;
      permissions: string[];
    }>;
    expect(roles.length).toBe(5);
    const admin = roles.find((r) => r.role_code === 'ADMINISTRATOR')!;
    const teacher = roles.find((r) => r.role_code === 'TEACHER')!;
    expect(admin.singleton_per_school).toBe(true);
    expect(admin.permissions).not.toContain('assignment.teacher.manage');
    expect(teacher.permissions).toContain('assignment.teacher.manage');
  });

  it('supports editing classes, sections, subjects, and guardians with audit trail', async () => {
    const overview = await request(app.getHttpServer())
      .get('/v1/classes/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const firstClass = overview.body.data.classes[0] as { id: string; name: string };
    const firstSection = overview.body.data.sections[0] as { id: string; name: string };
    const firstSubject = overview.body.data.subjects[0] as { id: string; name: string };

    const updatedClass = await request(app.getHttpServer())
      .patch(`/v1/classes/${firstClass.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ display_order: 2 })
      .expect(200);
    expect(updatedClass.body.data.display_order).toBe(2);

    const updatedSection = await request(app.getHttpServer())
      .patch(`/v1/sections/${firstSection.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ capacity: 45 })
      .expect(200);
    expect(updatedSection.body.data.capacity).toBe(45);

    const updatedSubject = await request(app.getHttpServer())
      .patch(`/v1/subjects/${firstSubject.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `${firstSubject.name} Updated` })
      .expect(200);
    expect(updatedSubject.body.data.name).toBe(`${firstSubject.name} Updated`);

    const subStatus = await request(app.getHttpServer())
      .patch(`/v1/subjects/${firstSubject.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' })
      .expect(200);
    expect(subStatus.body.data.status).toBe('INACTIVE');

    await request(app.getHttpServer())
      .patch(`/v1/subjects/${firstSubject.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' })
      .expect(200);

    const guardians = await request(app.getHttpServer())
      .get('/v1/guardians')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const firstGuardian = guardians.body.data[0] as { id: string; name: string };
    const updatedGuardian = await request(app.getHttpServer())
      .patch(`/v1/guardians/${firstGuardian.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '+00-99999-11111' })
      .expect(200);
    expect(updatedGuardian.body.data.phone).toBe('+00-99999-11111');
  });

  it('supports editing announcements, examinations, homework, assignments, and study materials with file link', async () => {
    const anns = await request(app.getHttpServer())
      .get('/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const firstAnn = anns.body.data[0] as { id: string };
    const editedAnn = await request(app.getHttpServer())
      .patch(`/v1/announcements/${firstAnn.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Updated Exhibition Notice' })
      .expect(200);
    expect(editedAnn.body.data.title).toBe('Updated Exhibition Notice');

    const exams = await request(app.getHttpServer())
      .get('/v1/examinations')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const firstExam = exams.body.data.examinations[0] as { id: string };
    const editedExam = await request(app.getHttpServer())
      .patch(`/v1/examinations/${firstExam.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Mid-Term Examination (Revised)' })
      .expect(200);
    expect(editedExam.body.data.name).toBe('Mid-Term Examination (Revised)');

    const hwList = await request(app.getHttpServer())
      .get('/v1/homework')
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(200);
    const firstHw = hwList.body.data[0] as { id: string };
    const editedHw = await request(app.getHttpServer())
      .patch(`/v1/homework/${firstHw.id}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ title: 'Updated Algebra Practice' })
      .expect(200);
    expect(editedHw.body.data.title).toBe('Updated Algebra Practice');

    const asnList = await request(app.getHttpServer())
      .get('/v1/assignments')
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(200);
    const firstAsn = asnList.body.data[0] as { id: string };
    const editedAsn = await request(app.getHttpServer())
      .patch(`/v1/assignments/${firstAsn.id}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ max_marks: 30 })
      .expect(200);
    expect(Number(editedAsn.body.data.max_marks)).toBe(30);

    // Admin must NOT edit Teacher-owned assignments (B4 excluded)
    await request(app.getHttpServer())
      .patch(`/v1/assignments/${firstAsn.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ max_marks: 50 })
      .expect(403);

    const matList = await request(app.getHttpServer())
      .get('/v1/study-materials')
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(200);
    const firstMat = matList.body.data[0] as { id: string };
    const upload = await request(app.getHttpServer())
      .post('/v1/files/upload')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        original_name: 'chapter-notes.txt',
        mime_type: 'text/plain',
        content_base64: Buffer.from('Sample Horizon Academy Study Notes').toString('base64'),
        record_type: 'study_material',
        record_id: firstMat.id,
        classification: 'INTERNAL'
      })
      .expect(201);

    const linkedMat = await request(app.getHttpServer())
      .patch(`/v1/study-materials/${firstMat.id}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ file_id: upload.body.data.id })
      .expect(200);
    expect(linkedMat.body.data.file_id).toBe(upload.body.data.id);
  });

  it('lists concessions/refunds, supports deleting draft timetable entries, and logs backup restore requests', async () => {
    const concList = await request(app.getHttpServer())
      .get('/v1/fees/concessions-refunds')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(concList.body.data)).toBe(true);

    const tt = await request(app.getHttpServer())
      .get('/v1/timetable')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const pubVerId = tt.body.data.version.id as string;

    const draft = await request(app.getHttpServer())
      .post('/v1/timetable/versions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Draft E2E Clone', clone_from_version_id: pubVerId })
      .expect(201);

    const draftView = await request(app.getHttpServer())
      .get(`/v1/timetable?version_id=${draft.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const entryToDelete = draftView.body.data.entries[0] as { id: string };

    // Deleting from PUBLISHED timetable must fail
    const pubEntry = tt.body.data.entries[0] as { id: string };
    await request(app.getHttpServer())
      .delete(`/v1/timetable/entries/${pubEntry.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    // Deleting from DRAFT timetable succeeds
    await request(app.getHttpServer())
      .delete(`/v1/timetable/entries/${entryToDelete.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Backup snapshot + governed restore request
    const snap = await request(app.getHttpServer())
      .post('/v1/backups/create')
      .set('Authorization', `Bearer ${directorToken}`)
      .expect(201);
    const ref = snap.body.data.backup_reference as string;

    const restoreReq = await request(app.getHttpServer())
      .post('/v1/backups/restore-request')
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ backup_reference: ref, reason: 'E2E governed restore verification check' })
      .expect(201);
    expect(restoreReq.body.data.event_type).toBe('RESTORE_REQUESTED');

    // Clean up snapshot file created during test
    const snapPath = path.resolve(process.cwd(), 'backups', ref);
    if (fs.existsSync(snapPath)) fs.unlinkSync(snapPath);
  });
});
