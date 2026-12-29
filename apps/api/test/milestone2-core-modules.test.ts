import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { runMigrationsUp } from '../src/database/migration-runner';
import { DEMO_IDS, SeedService } from '../src/modules/demo/seed.service';

const PW = {
  director: 'DirPassM2!1',
  administrator: 'AdmPassM2!2',
  teacher: 'TchPassM2!3',
  parent: 'ParPassM2!4',
  student: 'StuPassM2!5'
};

describe('Milestone 2: Settings, Users, Students, Staff, Admissions & Classes', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let directorToken = '';
  let adminToken = '';
  let teacherToken = '';
  let parentToken = '';
  let studentToken = '';

  async function loginAs(email: string, password: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ identifier: email, password })
      .expect(201);
    return res.body.data.access_token as string;
  }

  beforeAll(async () => {
    process.env.PGLITE_DATA_DIR = ':memory:';
    process.env.DATABASE_DRIVER = 'pglite';
    process.env.SEED_ON_BOOT = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();

    db = app.get(DatabaseService);
    await runMigrationsUp(db);
    await app.get(SeedService).seedDemoDataset(PW);

    directorToken = await loginAs('director@horizon.demo.invalid', PW.director);
    adminToken = await loginAs('admin@horizon.demo.invalid', PW.administrator);
    teacherToken = await loginAs('ananya.sharma@horizon.demo.invalid', PW.teacher);
    parentToken = await loginAs('priya.kapoor@horizon.demo.invalid', PW.parent);
    studentToken = await loginAs('aarav.kapoor@horizon.demo.invalid', PW.student);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('prevents Administrator from modifying Director or creating a second Administrator', async () => {
    await request(app.getHttpServer())
      .patch(`/v1/users/${DEMO_IDS.USER_DIRECTOR}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/v1/users')
      .set('Authorization', `Bearer ${directorToken}`)
      .send({
        email: 'second.admin@horizon.demo.invalid',
        display_name: 'Duplicate Admin',
        role_code: 'ADMINISTRATOR',
        password: 'StrongPassword!99'
      })
      .expect(409);
  });

  it('enforces strict student isolation across Teacher, Parent, and Student roles', async () => {
    // Teacher 1 (Ananya Sharma) is assigned only to Class 6-A (Aarav Kapoor), NOT Kabir Das (Class 7-A)
    const teacherStudents = await request(app.getHttpServer())
      .get('/v1/students')
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(200);
    const teacherStudentIds = (teacherStudents.body.data as Array<{ id: string }>).map((s) => s.id);
    expect(teacherStudentIds).toContain(DEMO_IDS.STUDENT_1);
    expect(teacherStudentIds).not.toContain(DEMO_IDS.STUDENT_3);

    await request(app.getHttpServer())
      .get(`/v1/students/${DEMO_IDS.STUDENT_3}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(403);

    // Parent 1 (Priya Kapoor) can view Aarav & Diya, NOT Kabir Das
    await request(app.getHttpServer())
      .get(`/v1/students/${DEMO_IDS.STUDENT_1}`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/v1/students/${DEMO_IDS.STUDENT_3}`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(403);

    // Student 1 (Aarav) can view self, NOT sibling Diya
    await request(app.getHttpServer())
      .get(`/v1/students/${DEMO_IDS.STUDENT_1}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/v1/students/${DEMO_IDS.STUDENT_2}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);
  });

  it('handles Admission lifecycle, transactional conversion, and prevents duplicate conversion', async () => {
    // Create & submit new admission
    const createRes = await request(app.getHttpServer())
      .post('/v1/admissions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        applicant_name: 'Riya Kulkarni',
        date_of_birth: '2014-08-22',
        gender: 'FEMALE',
        target_class_id: DEMO_IDS.CLASS_6,
        session_id: DEMO_IDS.SESSION_ACTIVE,
        guardian_name: 'Sunil Kulkarni',
        guardian_phone: '+00-90000-00088',
        submit_now: true
      })
      .expect(201);
    const appId = createRes.body.data.id as string;

    // Cannot convert before APPROVED
    await request(app.getHttpServer())
      .post(`/v1/admissions/${appId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ student_number: 'STU-2026-888' })
      .expect(400);

    // Approve then convert
    await request(app.getHttpServer())
      .post(`/v1/admissions/${appId}/transition`)
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ state: 'APPROVED', remarks: 'Verified documents' })
      .expect(201);

    const convRes = await request(app.getHttpServer())
      .post(`/v1/admissions/${appId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student_number: 'STU-2026-888',
        section_id: DEMO_IDS.SECTION_6_A,
        roll_number: '6A-10'
      })
      .expect(201);
    expect(convRes.body.data.student.student_number).toBe('STU-2026-888');

    // Duplicate conversion blocked
    await request(app.getHttpServer())
      .post(`/v1/admissions/${appId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ student_number: 'STU-2026-889' })
      .expect(409);
  });

  it('maintains separate class/section counts, Class Teacher history, and student section transfer', async () => {
    const overview = await request(app.getHttpServer())
      .get('/v1/classes/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(overview.body.data.summary.class_count).toBe(4);
    expect(overview.body.data.summary.section_count).toBe(5);

    // Replace Class Teacher on 6-A -> old row kept inactive in history
    await request(app.getHttpServer())
      .post('/v1/allocations/teachers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        session_id: DEMO_IDS.SESSION_ACTIVE,
        staff_id: DEMO_IDS.STAFF_TEACHER_2,
        section_id: DEMO_IDS.SECTION_6_A,
        assignment_type: 'CLASS_TEACHER'
      })
      .expect(201);

    const historyRes = await db.query<{ is_active: boolean }>(
      `SELECT is_active FROM teacher_assignments
       WHERE section_id = $1 AND assignment_type = 'CLASS_TEACHER'`,
      [DEMO_IDS.SECTION_6_A]
    );
    expect(historyRes.rows.filter((r) => r.is_active).length).toBe(1);
    expect(historyRes.rows.length).toBe(2);

    // Transfer Diya (STUDENT_2) from 6-B to 6-A cleanly
    await request(app.getHttpServer())
      .post('/v1/allocations/students/transfer')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student_id: DEMO_IDS.STUDENT_2,
        session_id: DEMO_IDS.SESSION_ACTIVE,
        target_section_id: DEMO_IDS.SECTION_6_A,
        roll_number: '6A-11'
      })
      .expect(201);

    const enrRes = await db.query<{ state: string }>(
      'SELECT state FROM enrollments WHERE student_id = $1 AND session_id = $2',
      [DEMO_IDS.STUDENT_2, DEMO_IDS.SESSION_ACTIVE]
    );
    expect(enrRes.rows.filter((r) => r.state === 'ACTIVE').length).toBe(1);
    expect(enrRes.rows.filter((r) => r.state === 'TRANSFERRED').length).toBe(1);
  });

  it('enforces optimistic policy versioning in School Settings and links Staff Leave to Approvals', async () => {
    const policy1 = await request(app.getHttpServer())
      .put('/v1/settings/policies/consumer_student_attendance_request')
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ policy_value: { enabled: true }, expected_version: 1 })
      .expect(200);
    expect(policy1.body.data.version).toBe(2);

    // Stale expected_version fails with 409 Conflict
    await request(app.getHttpServer())
      .put('/v1/settings/policies/consumer_student_attendance_request')
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ policy_value: { enabled: false }, expected_version: 1 })
      .expect(409);

    // Teacher submits leave request -> creates linked approval_request
    const leaveRes = await request(app.getHttpServer())
      .post('/v1/staff/leave-requests')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        starts_on: '2026-12-20',
        ends_on: '2026-12-21',
        leave_type: 'CASUAL',
        reason: 'Family commitment'
      })
      .expect(201);
    expect(leaveRes.body.data.approval_request_id).toBeTruthy();
  });
});
