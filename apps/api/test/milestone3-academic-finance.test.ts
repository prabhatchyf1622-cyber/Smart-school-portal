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
  director: 'DirPassM3!1',
  administrator: 'AdmPassM3!2',
  teacher: 'TchPassM3!3',
  parent: 'ParPassM3!4',
  student: 'StuPassM3!5'
};

describe('Milestone 3: Timetable, Attendance, Academic, Exams/Results & Finance', () => {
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

  it('detects timetable slot conflicts and preserves permanent entries during substitutions', async () => {
    const draftVer = await request(app.getHttpServer())
      .post('/v1/timetable/versions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Revision 2 Draft',
        clone_from_version_id: DEMO_IDS.TIMETABLE_VER
      })
      .expect(201);
    const versionId = draftVer.body.data.id as string;

    const p1 = '51100000-0000-4000-8000-000000000001';
    const p3Break = '51100000-0000-4000-8000-000000000003';

    // Rejects scheduling on break period
    await request(app.getHttpServer())
      .post('/v1/timetable/entries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        version_id: versionId,
        section_id: DEMO_IDS.SECTION_6_A,
        subject_id: DEMO_IDS.SUBJECT_MATH,
        teacher_id: DEMO_IDS.STAFF_TEACHER_1,
        period_id: p3Break,
        day_of_week: 2,
        room: 'Room 201'
      })
      .expect(400);

    // Rejects teacher conflict (STAFF_TEACHER_1 is already teaching 6-A in Period 1 Day 1)
    await request(app.getHttpServer())
      .post('/v1/timetable/entries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        version_id: versionId,
        section_id: DEMO_IDS.SECTION_PN_A,
        subject_id: DEMO_IDS.SUBJECT_MATH,
        teacher_id: DEMO_IDS.STAFF_TEACHER_1,
        period_id: p1,
        day_of_week: 1,
        room: 'Room 101'
      })
      .expect(409);

    // Substitution rejects busy teacher in Period 1, succeeds for free teacher in Period 2, and preserves original entry
    const tt = await request(app.getHttpServer())
      .get('/v1/timetable')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const entries = tt.body.data.entries as Array<{ id: string; teacher_id: string; period_number: number }>;
    const period1Entry = entries.find((e) => e.period_number === 1)!;
    const period2Entry = entries.find((e) => e.period_number === 2)!;

    // STAFF_TEACHER_3 is busy in Period 1 Day 1 -> conflict 409
    await request(app.getHttpServer())
      .post('/v1/timetable/substitutions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        timetable_entry_id: period1Entry.id,
        substitution_date: '2026-12-15',
        substitute_teacher_id: DEMO_IDS.STAFF_TEACHER_3,
        reason: 'Conflict check'
      })
      .expect(409);

    // STAFF_TEACHER_3 is free in Period 2 Day 1 -> 201
    await request(app.getHttpServer())
      .post('/v1/timetable/substitutions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        timetable_entry_id: period2Entry.id,
        substitution_date: '2026-12-15',
        substitute_teacher_id: DEMO_IDS.STAFF_TEACHER_3,
        reason: 'Workshop duty'
      })
      .expect(201);

    const ttAfter = await request(app.getHttpServer())
      .get('/v1/timetable')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(ttAfter.body.data.substitutions.length).toBeGreaterThanOrEqual(1);
    const p2After = (ttAfter.body.data.entries as Array<{ id: string; teacher_id: string }>).find(
      (e) => e.id === period2Entry.id
    );
    expect(p2After?.teacher_id).toBe(period2Entry.teacher_id);
  });

  it('distinguishes NOT_SUBMITTED from ABSENT and processes audited attendance corrections', async () => {
    const attAdmin = await request(app.getHttpServer())
      .get('/v1/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const sec7a = (attAdmin.body.data.sections as Array<{ section_id: string; submission_state: string; absent_count: number }>)
      .find((s) => s.section_id === DEMO_IDS.SECTION_7_A);
    expect(sec7a?.submission_state).toBe('NOT_SUBMITTED');
    expect(sec7a?.absent_count).toBe(0);

    // Parent requests correction for Aarav
    const parentAtt = await request(app.getHttpServer())
      .get(`/v1/attendance?student_id=${DEMO_IDS.STUDENT_1}`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    const recordId = parentAtt.body.data.records[0].id as string;

    const corrReq = await request(app.getHttpServer())
      .post('/v1/attendance/corrections')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        attendance_record_id: recordId,
        requested_status: 'LATE',
        reason: 'Bus delay in morning'
      })
      .expect(201);

    // Teacher approves correction -> updates record atomically to CORRECTED
    await request(app.getHttpServer())
      .post(`/v1/attendance/corrections/${corrReq.body.data.id}/decide`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ decision: 'APPROVED', remarks: 'Confirmed with transport desk' })
      .expect(201);

    const updatedRec = await db.query<{ status: string; submission_state: string }>(
      'SELECT status, submission_state FROM attendance_records WHERE id = $1',
      [recordId]
    );
    expect(updatedRec.rows[0]?.status).toBe('LATE');
    expect(updatedRec.rows[0]?.submission_state).toBe('CORRECTED');
  });

  it('enforces B4 Administrator boundary and Teacher-Student assignment lifecycle', async () => {
    // Administrator CANNOT create assignments (B4 excluded)
    await request(app.getHttpServer())
      .post('/v1/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        section_id: DEMO_IDS.SECTION_6_A,
        subject_id: DEMO_IDS.SUBJECT_MATH,
        session_id: DEMO_IDS.SESSION_ACTIVE,
        title: 'Should Be Blocked',
        instructions: 'N/A',
        due_at: new Date(Date.now() + 86400000).toISOString(),
        publish_now: true
      })
      .expect(403);

    // Teacher creates and publishes assignment
    const assignRes = await request(app.getHttpServer())
      .post('/v1/assignments')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        section_id: DEMO_IDS.SECTION_6_A,
        subject_id: DEMO_IDS.SUBJECT_MATH,
        session_id: DEMO_IDS.SESSION_ACTIVE,
        title: 'Geometry Shapes Worksheet',
        instructions: 'Identify 5 geometric solids.',
        max_marks: 20,
        due_at: new Date(Date.now() + 86400000 * 3).toISOString(),
        publish_now: true
      })
      .expect(201);
    const assignId = assignRes.body.data.id as string;

    // Parent blocked from submitting on student's behalf by policy
    await request(app.getHttpServer())
      .post(`/v1/assignments/${assignId}/submissions`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ submission_text: 'Parent attempt', student_id: DEMO_IDS.STUDENT_1 })
      .expect(403);

    // Student submits once; duplicate final submission rejected 409
    const subRes = await request(app.getHttpServer())
      .post(`/v1/assignments/${assignId}/submissions`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ submission_text: 'Cube, sphere, cone, cylinder, prism' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/v1/assignments/${assignId}/submissions`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ submission_text: 'Duplicate submit' })
      .expect(409);

    // Teacher grades submission
    const gradeRes = await request(app.getHttpServer())
      .post(`/v1/assignments/submissions/${subRes.body.data.id}/grade`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ marks_awarded: 19, teacher_feedback: 'Excellent examples!', release_feedback: true })
      .expect(201);
    expect(gradeRes.body.data.state).toBe('GRADED');
  });

  it('hides unpublished VERIFIED results from Consumers until published and tracks controlled corrections', async () => {
    // Parent initially sees ONLY Aarav's PUBLISHED result, NOT Diya's VERIFIED result
    const initialResults = await request(app.getHttpServer())
      .get('/v1/results')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    const studentIds = (initialResults.body.data as Array<{ student_id: string }>).map(
      (r) => r.student_id
    );
    expect(studentIds).toContain(DEMO_IDS.STUDENT_1);
    expect(studentIds).not.toContain(DEMO_IDS.STUDENT_2);

    const diyaResult = await db.query<{ id: string }>(
      'SELECT id FROM results WHERE student_id = $1 LIMIT 1',
      [DEMO_IDS.STUDENT_2]
    );
    const diyaResultId = diyaResult.rows[0]!.id;

    // Teacher cannot publish results
    await request(app.getHttpServer())
      .post(`/v1/results/${diyaResultId}/publish`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(403);

    // Director publishes Diya's verified result -> now visible to Parent
    await request(app.getHttpServer())
      .post(`/v1/results/${diyaResultId}/publish`)
      .set('Authorization', `Bearer ${directorToken}`)
      .expect(201);

    const afterPublish = await request(app.getHttpServer())
      .get(`/v1/results?student_id=${DEMO_IDS.STUDENT_2}`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    expect(afterPublish.body.data.length).toBe(1);

    // Controlled correction increments version
    const corrected = await request(app.getHttpServer())
      .post(`/v1/results/${diyaResultId}/correct`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        reason: 'Retotaling adjustment on Science lab question',
        items: [
          { subject_id: DEMO_IDS.SUBJECT_MATH, marks: 81, max_marks: 100 },
          { subject_id: DEMO_IDS.SUBJECT_SCI, marks: 88, max_marks: 100 }
        ]
      })
      .expect(201);
    expect(corrected.body.data.state).toBe('CORRECTED');
    expect(Number(corrected.body.data.total_marks)).toBe(169);
  });

  it('rejects failed payments from collected totals and processes signed sandbox webhooks idempotently', async () => {
    const beforeFees = await request(app.getHttpServer())
      .get('/v1/fees')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const initialCollected = Number(beforeFees.body.data.summary.total_collected);

    // Failed collection does NOT increment collected total or create receipt
    const failedPay = await request(app.getHttpServer())
      .post('/v1/fees/collect')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fee_item_id: DEMO_IDS.FEE_ITEM_2,
        amount: 12000,
        payment_method: 'CARD_SANDBOX',
        simulate_outcome: 'FAILED'
      })
      .expect(201);
    expect(failedPay.body.data.counted_as_collected).toBe(false);
    expect(failedPay.body.data.receipt).toBeNull();

    const afterFailed = await request(app.getHttpServer())
      .get('/v1/fees')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Number(afterFailed.body.data.summary.total_collected)).toBe(initialCollected);

    // Parent initiates sandbox online payment intent for Diya's overdue fee
    const intentRes = await request(app.getHttpServer())
      .post('/v1/payments/intents')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ fee_item_id: DEMO_IDS.FEE_ITEM_2, provider: 'sandbox_pay' })
      .expect(201);
    const ref = intentRes.body.data.provider_reference as string;
    const sig = intentRes.body.data.sandbox_test_webhook_signature as string;

    // Invalid webhook signature is rejected 401
    await request(app.getHttpServer())
      .post('/v1/payments/webhooks/sandbox_pay')
      .set('x-sandbox-signature', 'bad-signature-0000')
      .send({ provider_reference: ref, outcome: 'SUCCESSFUL' })
      .expect(401);

    // Valid signature confirms payment & issues receipt
    const hook1 = await request(app.getHttpServer())
      .post('/v1/payments/webhooks/sandbox_pay')
      .set('x-sandbox-signature', sig)
      .send({ provider_reference: ref, outcome: 'SUCCESSFUL' })
      .expect(201);
    expect(hook1.body.data.payment.state).toBe('SUCCESSFUL');
    expect(hook1.body.data.receipt.receipt_number).toMatch(/^RCPT-/);

    // Replaying same webhook is idempotent (does not double-collect)
    const hook2 = await request(app.getHttpServer())
      .post('/v1/payments/webhooks/sandbox_pay')
      .set('x-sandbox-signature', sig)
      .send({ provider_reference: ref, outcome: 'SUCCESSFUL' })
      .expect(201);
    expect(hook2.body.data.idempotent_replay).toBe(true);
  });
});
