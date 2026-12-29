import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/database/database.service';
import { runMigrationsUp } from '../src/database/migration-runner';
import { DEMO_IDS, SeedService } from '../src/modules/demo/seed.service';

const PW = {
  director: 'DirPassM4!1',
  administrator: 'AdmPassM4!2',
  teacher: 'TchPassM4!3',
  parent: 'ParPassM4!4',
  student: 'StuPassM4!5'
};

describe('Milestone 4: Governance, Files, Unified WS Chat, Calls, Reports, Backups & Consumer APIs', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let baseUrl = '';
  let wsBaseUrl = '';
  let tempUploadDir = '';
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
    tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-school-uploads-'));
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

    const address = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}`;
    wsBaseUrl = `ws://127.0.0.1:${address.port}/ws`;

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
    if (tempUploadDir && fs.existsSync(tempUploadDir)) {
      fs.rmSync(tempUploadDir, { recursive: true, force: true });
    }
  });

  it('enforces approval financial threshold and atomically updates linked expense on Director decision', async () => {
    const approvals = await request(app.getHttpServer())
      .get('/v1/approvals?state=PENDING')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const expenseApproval = (approvals.body.data as Array<{ id: string; category: string }>).find(
      (a) => a.category === 'EXPENSE_APPROVAL'
    )!;

    // ₹7,500 exceeds admin threshold (₹5,000) -> Admin blocked 403
    await request(app.getHttpServer())
      .post(`/v1/approvals/${expenseApproval.id}/decide`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', remarks: 'Trying above limit' })
      .expect(403);

    // Director approves -> updates expense state to APPROVED; duplicate decision blocked 409
    await request(app.getHttpServer())
      .post(`/v1/approvals/${expenseApproval.id}/decide`)
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ decision: 'APPROVED', remarks: 'Approved for lab maintenance' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/v1/approvals/${expenseApproval.id}/decide`)
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ decision: 'REJECTED', remarks: 'Duplicate decision attempt' })
      .expect(409);

    const expenses = await request(app.getHttpServer())
      .get('/v1/expenses')
      .set('Authorization', `Bearer ${directorToken}`)
      .expect(200);
    expect(expenses.body.data[0].state).toBe('APPROVED');
  });

  it('keeps draft announcements hidden from Consumers and records sandbox SMS/Email dispatch on publish', async () => {
    const draft = await request(app.getHttpServer())
      .post('/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Internal Draft Circular',
        content: 'Not published yet.',
        category: 'GENERAL',
        target_audience: 'PARENTS',
        publish_now: false
      })
      .expect(201);

    const parentListBefore = await request(app.getHttpServer())
      .get('/v1/announcements')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    expect((parentListBefore.body.data as Array<{ id: string }>).some((a) => a.id === draft.body.data.id)).toBe(false);

    await request(app.getHttpServer())
      .post(`/v1/announcements/${draft.body.data.id}/transition`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED' })
      .expect(201);

    const parentListAfter = await request(app.getHttpServer())
      .get('/v1/announcements')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    expect((parentListAfter.body.data as Array<{ id: string }>).some((a) => a.id === draft.body.data.id)).toBe(true);

    const sandboxLog = await request(app.getHttpServer())
      .get('/v1/notifications/sandbox-log')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(sandboxLog.body.data.sandbox_notice).toContain('Simulated Sandbox Adapter');
    expect(sandboxLog.body.data.dispatches.length).toBeGreaterThanOrEqual(1);
  });

  it('quarantines unsafe/malware uploads and serves clean private files via HMAC-signed URLs', async () => {
    // Disallowed executable extension rejected
    await request(app.getHttpServer())
      .post('/v1/files/upload')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        original_name: 'payload.exe',
        mime_type: 'application/x-msdownload',
        content_base64: Buffer.from('MZfakeexe').toString('base64'),
        record_type: 'study_material',
        record_id: DEMO_IDS.HOMEWORK_1
      })
      .expect(400);

    // EICAR test virus quarantined 422
    const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
    await request(app.getHttpServer())
      .post('/v1/files/upload')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        original_name: 'notes.txt',
        mime_type: 'text/plain',
        content_base64: Buffer.from(eicar).toString('base64'),
        record_type: 'study_material',
        record_id: DEMO_IDS.HOMEWORK_1
      })
      .expect(422);

    // Clean file upload + signed access URL download
    const cleanUpload = await request(app.getHttpServer())
      .post('/v1/files/upload')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        original_name: 'fractions-notes.txt',
        mime_type: 'text/plain',
        content_base64: Buffer.from('Fractions lesson guide content').toString('base64'),
        record_type: 'homework',
        record_id: DEMO_IDS.HOMEWORK_1
      })
      .expect(201);

    const signed = await request(app.getHttpServer())
      .get(`/v1/files/${cleanUpload.body.data.id}/access-url`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);

    const dlPath = signed.body.data.download_path as string;
    const dlRes = await fetch(`${baseUrl}${dlPath}`);
    expect(dlRes.status).toBe(200);
    expect(await dlRes.text()).toBe('Fractions lesson guide content');

    // Tampered signature rejected 401
    const badRes = await fetch(`${baseUrl}${dlPath.replace(/sig=[a-f0-9]+/, 'sig=0000')}`);
    expect(badRes.status).toBe(401);
  });

  it('runs unified chat, WebSocket real-time events, call signaling, child-safety & moderation', async () => {
    // 1. Unauthenticated WebSocket rejected with 4401
    await new Promise<void>((resolve) => {
      const unauthWs = new WebSocket(wsBaseUrl);
      unauthWs.on('close', (code) => {
        expect(code).toBe(4401);
        resolve();
      });
    });

    // 2. Connect authenticated Teacher WebSocket & capture real-time events
    const receivedEvents: Array<{ event: string; payload: Record<string, unknown> }> = [];
    const teacherWs = await new Promise<WebSocket>((resolve, reject) => {
      const ws = new WebSocket(`${wsBaseUrl}?token=${encodeURIComponent(teacherToken)}`);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as { event: string; payload: Record<string, unknown> };
        receivedEvents.push(msg);
        if (msg.event === 'connection.ready') resolve(ws);
      });
      ws.on('error', reject);
    });

    // 3. Parent cannot message unrelated student (Kabir)
    await request(app.getHttpServer())
      .post('/v1/conversations')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        type: 'parent_teacher',
        student_id: DEMO_IDS.STUDENT_3,
        subject: 'Unauthorized child attempt'
      })
      .expect(403);

    // 4. Student cannot open adult direct chat with unrelated teacher (TEACHER_2 not assigned to 6-A Math/Student? Wait: TEACHER_2 teaches Science in 6-A, TEACHER_3 teaches 7-A only!)
    await request(app.getHttpServer())
      .post('/v1/conversations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        type: 'student_teacher',
        target_user_id: DEMO_IDS.USER_TEACHER_3,
        subject: 'Unassigned teacher check'
      })
      .expect(403);

    // 5. Parent sends message to seeded Parent-Teacher conversation -> Teacher WS receives message.created
    const sendRes = await request(app.getHttpServer())
      .post(`/v1/conversations/${DEMO_IDS.CONV_PARENT_TEACHER}/messages`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        client_message_id: 'ws-test-msg-1',
        body: 'Thank you Ms. Ananya, Aarav uploaded his work.'
      })
      .expect(201);

    // Idempotent retry returns same message ID
    const retryRes = await request(app.getHttpServer())
      .post(`/v1/conversations/${DEMO_IDS.CONV_PARENT_TEACHER}/messages`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        client_message_id: 'ws-test-msg-1',
        body: 'Thank you Ms. Ananya, Aarav uploaded his work.'
      })
      .expect(201);
    expect(retryRes.body.data.id).toBe(sendRes.body.data.id);

    // 6. Blocked term triggers automated moderation quarantine 422
    await request(app.getHttpServer())
      .post(`/v1/conversations/${DEMO_IDS.CONV_PARENT_TEACHER}/messages`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        client_message_id: 'ws-test-msg-blocked',
        body: 'Please share your personal_whatsapp or bank_otp.'
      })
      .expect(422);

    // 7. Call invite + join + WebRTC SDP offer signaling + end
    const callRes = await request(app.getHttpServer())
      .post(`/v1/conversations/${DEMO_IDS.CONV_PARENT_TEACHER}/calls`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ call_type: 'VIDEO' })
      .expect(201);
    expect(callRes.body.data.recording_enabled).toBe(false);
    const callId = callRes.body.data.call.id as string;

    await request(app.getHttpServer())
      .post(`/v1/calls/${callId}/join`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(`/v1/calls/${callId}/signal`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ signal_type: 'offer', data: { sdp: 'v=0-demo-sdp', type: 'offer' } })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/v1/calls/${callId}/end`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ reason: 'completed' })
      .expect(201);

    // Wait briefly for WebSocket delivery
    await new Promise((r) => setTimeout(r, 150));
    teacherWs.close();

    const eventNames = receivedEvents.map((e) => e.event);
    expect(eventNames).toContain('message.created');
    expect(eventNames).toContain('call.invited');
    expect(eventNames).toContain('call.offer');
    expect(eventNames).toContain('call.ended');
  });

  it('serves Dashboards, Consolidated/Exception Reports, CSV export, Backup/Verify & Consumer Home', async () => {
    const dirDash = await request(app.getHttpServer())
      .get('/v1/dashboard')
      .set('Authorization', `Bearer ${directorToken}`)
      .expect(200);
    expect(dirDash.body.data.school_overview.total_classes).toBeGreaterThanOrEqual(4);
    expect(dirDash.body.data.academic_overview.active_assignments).toBeUndefined();

    const report = await request(app.getHttpServer())
      .get('/v1/reports/consolidated')
      .set('Authorization', `Bearer ${directorToken}`)
      .expect(200);
    expect(Array.isArray(report.body.data.exceptions)).toBe(true);

    const csvRes = await request(app.getHttpServer())
      .get('/v1/reports/export?type=STUDENTS&format=json')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csvRes.body.data.csv).toContain('STU-2026-001');

    // Backup snapshot create & checksum verify (G6)
    const bkp = await request(app.getHttpServer())
      .post('/v1/backups/create')
      .set('Authorization', `Bearer ${directorToken}`)
      .expect(201);
    const ref = bkp.body.data.backup_reference as string;

    const ver = await request(app.getHttpServer())
      .post('/v1/backups/verify')
      .set('Authorization', `Bearer ${directorToken}`)
      .send({ backup_reference: ref })
      .expect(201);
    expect(ver.body.data.valid).toBe(true);
    // Clean up created backup artifact in test
    const bkpPath = path.resolve(process.cwd(), 'backups', ref);
    if (fs.existsSync(bkpPath)) fs.unlinkSync(bkpPath);

    // Consumer Children & Home (Parent vs Student)
    const childrenRes = await request(app.getHttpServer())
      .get('/v1/consumer/children')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    expect(childrenRes.body.data.length).toBe(2);

    const parentHome = await request(app.getHttpServer())
      .get(`/v1/consumer/home?student_id=${DEMO_IDS.STUDENT_2}`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    expect(parentHome.body.data.student.display_name).toBe('Diya Kapoor');
    expect(parentHome.body.data.fee_summary).toBeTruthy();

    // Parent blocked from viewing unrelated Kabir
    await request(app.getHttpServer())
      .get(`/v1/consumer/home?student_id=${DEMO_IDS.STUDENT_3}`)
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(403);

    const studentHome = await request(app.getHttpServer())
      .get('/v1/consumer/home')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(studentHome.body.data.student.display_name).toBe('Aarav Kapoor');
    expect(studentHome.body.data.fee_summary).toBeNull();
  });
});
