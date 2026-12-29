import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';

@Injectable()
export class TimetableService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async getTimetable(
    auth: AuthenticatedContext,
    filters: {
      session_id?: string;
      version_id?: string;
      section_id?: string;
      teacher_id?: string;
      student_id?: string;
      day_of_week?: number;
    } = {}
  ) {
    const sessionId = filters.session_id ?? (await this.scope.getActiveSessionId(auth.schoolId));

    // Resolve consumer target section strictly from active enrollment
    let effectiveSectionId = filters.section_id;
    if (auth.role === 'STUDENT') {
      const enr = await this.db.query<{ section_id: string }>(
        `SELECT section_id FROM enrollments
         WHERE school_id = $1 AND student_id = $2 AND session_id = $3 AND state = 'ACTIVE'`,
        [auth.schoolId, auth.studentId ?? null, sessionId]
      );
      effectiveSectionId = enr.rows[0]?.section_id;
      if (!effectiveSectionId) {
        return { version: null, periods: [], entries: [], substitutions: [] };
      }
    } else if (auth.role === 'PARENT') {
      const linked = await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId);
      const targetStudent = filters.student_id ?? linked[0];
      if (!targetStudent || !linked.includes(targetStudent)) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'You do not have an active verified link to this student.',
          HttpStatus.FORBIDDEN
        );
      }
      const enr = await this.db.query<{ section_id: string }>(
        `SELECT section_id FROM enrollments
         WHERE school_id = $1 AND student_id = $2 AND session_id = $3 AND state = 'ACTIVE'`,
        [auth.schoolId, targetStudent, sessionId]
      );
      effectiveSectionId = enr.rows[0]?.section_id;
      if (!effectiveSectionId) {
        return { version: null, periods: [], entries: [], substitutions: [] };
      }
    }

    const canSeeDrafts = auth.role === 'DIRECTOR' || auth.role === 'ADMINISTRATOR';
    const versionsRes = await this.db.query<{ id: string; state: string }>(
      `SELECT * FROM timetable_versions
       WHERE school_id = $1 AND session_id = $2
         ${filters.version_id ? 'AND id = $3' : canSeeDrafts ? '' : "AND state = 'PUBLISHED'"}
       ORDER BY CASE WHEN state = 'PUBLISHED' THEN 0 ELSE 1 END, revision_number DESC`,
      filters.version_id ? [auth.schoolId, sessionId, filters.version_id] : [auth.schoolId, sessionId]
    );

    const activeVersion = versionsRes.rows[0] ?? null;
    const periodsRes = await this.db.query(
      `SELECT * FROM timetable_periods
       WHERE school_id = $1 AND session_id = $2
       ORDER BY period_number ASC`,
      [auth.schoolId, sessionId]
    );

    if (!activeVersion) {
      return {
        version: null,
        versions: versionsRes.rows,
        periods: periodsRes.rows,
        entries: [],
        substitutions: []
      };
    }

    const entryClauses = ['te.version_id = $1', 'te.school_id = $2'];
    const entryParams: unknown[] = [activeVersion.id, auth.schoolId];
    let idx = 3;

    if (effectiveSectionId) {
      entryClauses.push(`te.section_id = $${idx++}`);
      entryParams.push(effectiveSectionId);
    }
    if (filters.teacher_id) {
      entryClauses.push(`te.teacher_id = $${idx++}`);
      entryParams.push(filters.teacher_id);
    } else if (auth.role === 'TEACHER' && !effectiveSectionId) {
      entryClauses.push(`te.teacher_id = $${idx++}`);
      entryParams.push(auth.staffId ?? '00000000-0000-0000-0000-000000000000');
    }
    if (filters.day_of_week) {
      entryClauses.push(`te.day_of_week = $${idx++}`);
      entryParams.push(filters.day_of_week);
    }

    const entriesRes = await this.db.query(
      `SELECT te.*, tp.period_number, tp.label AS period_label, tp.starts_at, tp.ends_at,
              sub.name AS subject_name, sub.code AS subject_code,
              st.display_name AS teacher_name,
              sec.name AS section_name, c.name AS class_name
       FROM timetable_entries te
       JOIN timetable_periods tp ON tp.id = te.period_id
       JOIN subjects sub ON sub.id = te.subject_id
       JOIN staff st ON st.id = te.teacher_id
       JOIN sections sec ON sec.id = te.section_id
       JOIN classes c ON c.id = sec.class_id
       WHERE ${entryClauses.join(' AND ')}
       ORDER BY te.day_of_week ASC, tp.period_number ASC`,
      entryParams
    );

    const subsRes = await this.db.query(
      `SELECT ts.*, st.display_name AS substitute_teacher_name
       FROM timetable_substitutions ts
       JOIN timetable_entries te ON te.id = ts.timetable_entry_id
       JOIN staff st ON st.id = ts.substitute_teacher_id
       WHERE te.version_id = $1 AND ts.school_id = $2 AND ts.status = 'ACTIVE'
       ORDER BY ts.substitution_date DESC`,
      [activeVersion.id, auth.schoolId]
    );

    return {
      version: activeVersion,
      versions: versionsRes.rows,
      periods: periodsRes.rows,
      entries: entriesRes.rows,
      substitutions: subsRes.rows
    };
  }

  async createPeriod(
    auth: AuthenticatedContext,
    payload: {
      session_id?: string;
      period_number: number;
      label: string;
      starts_at: string;
      ends_at: string;
      is_break: boolean;
    },
    correlationId: string
  ) {
    if (payload.ends_at <= payload.starts_at) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Period end time must be after start time.',
        HttpStatus.BAD_REQUEST,
        'ends_at'
      );
    }
    const sessionId = payload.session_id ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const overlap = await this.db.query<{ id: string; label: string }>(
      `SELECT id, label FROM timetable_periods
       WHERE school_id = $1 AND session_id = $2
         AND ($3::time < ends_at AND $4::time > starts_at)
       LIMIT 1`,
      [auth.schoolId, sessionId, payload.starts_at, payload.ends_at]
    );
    if (overlap.rows[0]) {
      throw new DomainException(
        ERROR_CODES.TIMETABLE_CONFLICT,
        `Period timing overlaps with existing period "${overlap.rows[0].label}".`,
        HttpStatus.CONFLICT
      );
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO timetable_periods (school_id, session_id, period_number, label, starts_at, ends_at, is_break)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        auth.schoolId,
        sessionId,
        payload.period_number,
        payload.label,
        payload.starts_at,
        payload.ends_at,
        payload.is_break
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'TIMETABLE_PERIOD_CREATED',
      module: 'Timetable',
      recordType: 'timetable_period',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async createVersion(
    auth: AuthenticatedContext,
    payload: { session_id?: string; title: string; effective_from?: string; clone_from_version_id?: string },
    correlationId: string
  ) {
    const sessionId = payload.session_id ?? (await this.scope.getActiveSessionId(auth.schoolId));

    return this.db.transaction(async (tx) => {
      const maxRev = await tx.query<{ max_rev: number }>(
        'SELECT COALESCE(MAX(revision_number), 0)::int AS max_rev FROM timetable_versions WHERE school_id = $1 AND session_id = $2',
        [auth.schoolId, sessionId]
      );
      const rev = Number(maxRev.rows[0]?.max_rev ?? 0) + 1;

      const verRes = await tx.query<{ id: string }>(
        `INSERT INTO timetable_versions (school_id, session_id, title, revision_number, state, effective_from, created_by)
         VALUES ($1, $2, $3, $4, 'DRAFT', COALESCE($5::date, CURRENT_DATE), $6)
         RETURNING *`,
        [auth.schoolId, sessionId, payload.title, rev, payload.effective_from ?? null, auth.userId]
      );
      const version = verRes.rows[0]!;

      if (payload.clone_from_version_id) {
        await tx.query(
          `INSERT INTO timetable_entries (school_id, version_id, section_id, subject_id, teacher_id, period_id, day_of_week, room)
           SELECT school_id, $1, section_id, subject_id, teacher_id, period_id, day_of_week, room
           FROM timetable_entries
           WHERE version_id = $2 AND school_id = $3`,
          [version.id, payload.clone_from_version_id, auth.schoolId]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'TIMETABLE_VERSION_CREATED',
          module: 'Timetable',
          recordType: 'timetable_version',
          recordId: version.id,
          updatedSummary: { title: payload.title, revision_number: rev },
          correlationId
        },
        tx
      );
      return version;
    });
  }

  async addEntry(
    auth: AuthenticatedContext,
    payload: {
      version_id: string;
      section_id: string;
      subject_id: string;
      teacher_id: string;
      period_id: string;
      day_of_week: number;
      room: string;
    },
    correlationId: string
  ) {
    const verRes = await this.db.query<{ state: string }>(
      'SELECT state FROM timetable_versions WHERE id = $1 AND school_id = $2',
      [payload.version_id, auth.schoolId]
    );
    if (!verRes.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Timetable version not found.', HttpStatus.NOT_FOUND);
    }
    if (verRes.rows[0].state !== 'DRAFT') {
      throw new DomainException(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        'Only DRAFT timetable versions can be edited directly. Create a new revision instead.',
        HttpStatus.BAD_REQUEST
      );
    }

    const periodRes = await this.db.query<{ is_break: boolean }>(
      'SELECT is_break FROM timetable_periods WHERE id = $1 AND school_id = $2',
      [payload.period_id, auth.schoolId]
    );
    if (!periodRes.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Period not found.', HttpStatus.NOT_FOUND);
    }
    if (periodRes.rows[0].is_break) {
      throw new DomainException(
        ERROR_CODES.TIMETABLE_CONFLICT,
        'Cannot schedule a teaching entry inside a designated break period.',
        HttpStatus.BAD_REQUEST
      );
    }

    const teacherRes = await this.db.query<{ status: string }>(
      'SELECT status FROM staff WHERE id = $1 AND school_id = $2',
      [payload.teacher_id, auth.schoolId]
    );
    if (!teacherRes.rows[0] || teacherRes.rows[0].status !== 'ACTIVE') {
      throw new DomainException(
        ERROR_CODES.TIMETABLE_CONFLICT,
        'Selected teacher is inactive or unavailable.',
        HttpStatus.BAD_REQUEST
      );
    }

    const conflicts = await this.db.query<{
      section_id: string;
      teacher_id: string;
      room: string;
    }>(
      `SELECT section_id, teacher_id, room
       FROM timetable_entries
       WHERE version_id = $1 AND day_of_week = $2 AND period_id = $3
         AND (section_id = $4 OR teacher_id = $5 OR LOWER(room) = LOWER($6))`,
      [
        payload.version_id,
        payload.day_of_week,
        payload.period_id,
        payload.section_id,
        payload.teacher_id,
        payload.room
      ]
    );
    if (conflicts.rows[0]) {
      const c = conflicts.rows[0];
      const reasons: string[] = [];
      if (c.teacher_id === payload.teacher_id) reasons.push('Teacher already assigned in this slot');
      if (c.section_id === payload.section_id) reasons.push('Section already has a class in this slot');
      if (c.room.toLowerCase() === payload.room.toLowerCase()) reasons.push('Classroom already occupied in this slot');
      throw new DomainException(
        ERROR_CODES.TIMETABLE_CONFLICT,
        `Timetable conflict detected: ${reasons.join('; ')}.`,
        HttpStatus.CONFLICT
      );
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO timetable_entries (
        school_id, version_id, section_id, subject_id, teacher_id, period_id, day_of_week, room
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        auth.schoolId,
        payload.version_id,
        payload.section_id,
        payload.subject_id,
        payload.teacher_id,
        payload.period_id,
        payload.day_of_week,
        payload.room
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'TIMETABLE_ENTRY_ADDED',
      module: 'Timetable',
      recordType: 'timetable_entry',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async deleteEntry(auth: AuthenticatedContext, entryId: string, correlationId: string) {
    const existing = await this.db.query<{ id: string; version_id: string; state: string }>(
      `SELECT te.id, te.version_id, tv.state
       FROM timetable_entries te
       JOIN timetable_versions tv ON tv.id = te.version_id
       WHERE te.id = $1 AND te.school_id = $2`,
      [entryId, auth.schoolId]
    );
    const row = existing.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Timetable entry not found.', HttpStatus.NOT_FOUND);
    }
    if (row.state !== 'DRAFT') {
      throw new DomainException(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        'Only entries in DRAFT timetable versions may be deleted.',
        HttpStatus.BAD_REQUEST
      );
    }
    await this.db.query('DELETE FROM timetable_entries WHERE id = $1 AND school_id = $2', [
      entryId,
      auth.schoolId
    ]);
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'TIMETABLE_ENTRY_DELETED',
      module: 'Timetable',
      recordType: 'timetable_entry',
      recordId: entryId,
      previousSummary: { version_id: row.version_id },
      correlationId
    });
    return { deleted: true, id: entryId };
  }

  async publishVersion(auth: AuthenticatedContext, versionId: string, correlationId: string) {
    return this.db.transaction(async (tx) => {
      const verRes = await tx.query<{ id: string; session_id: string; state: string; title: string }>(
        'SELECT id, session_id, state, title FROM timetable_versions WHERE id = $1 AND school_id = $2',
        [versionId, auth.schoolId]
      );
      const ver = verRes.rows[0];
      if (!ver) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Timetable version not found.', HttpStatus.NOT_FOUND);
      }

      await tx.query(
        `UPDATE timetable_versions
         SET state = 'SUPERSEDED', updated_at = NOW()
         WHERE school_id = $1 AND session_id = $2 AND state = 'PUBLISHED' AND id <> $3`,
        [auth.schoolId, ver.session_id, versionId]
      );

      const published = await tx.query(
        `UPDATE timetable_versions
         SET state = 'PUBLISHED', published_at = NOW(), published_by = $3, updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [versionId, auth.schoolId, auth.userId]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'TIMETABLE_PUBLISHED',
          module: 'Timetable',
          recordType: 'timetable_version',
          recordId: versionId,
          previousSummary: { state: ver.state },
          updatedSummary: { state: 'PUBLISHED', title: ver.title },
          correlationId
        },
        tx
      );
      return published.rows[0];
    });
  }

  async createSubstitution(
    auth: AuthenticatedContext,
    payload: {
      timetable_entry_id: string;
      substitution_date: string;
      substitute_teacher_id: string;
      substitute_room?: string;
      reason: string;
    },
    correlationId: string
  ) {
    const entryRes = await this.db.query<{
      id: string;
      version_id: string;
      period_id: string;
      day_of_week: number;
      teacher_id: string;
    }>(
      'SELECT id, version_id, period_id, day_of_week, teacher_id FROM timetable_entries WHERE id = $1 AND school_id = $2',
      [payload.timetable_entry_id, auth.schoolId]
    );
    const entry = entryRes.rows[0];
    if (!entry) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Timetable entry not found.', HttpStatus.NOT_FOUND);
    }

    // Check substitute teacher isn't already teaching in the same period/day
    const busy = await this.db.query<{ id: string }>(
      `SELECT id FROM timetable_entries
       WHERE version_id = $1 AND day_of_week = $2 AND period_id = $3 AND teacher_id = $4
       LIMIT 1`,
      [entry.version_id, entry.day_of_week, entry.period_id, payload.substitute_teacher_id]
    );
    if (busy.rows[0]) {
      throw new DomainException(
        ERROR_CODES.TIMETABLE_CONFLICT,
        'Substitute teacher is already scheduled for another class during that period.',
        HttpStatus.CONFLICT
      );
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO timetable_substitutions (
        school_id, timetable_entry_id, substitution_date, substitute_teacher_id,
        substitute_room, reason, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        auth.schoolId,
        payload.timetable_entry_id,
        payload.substitution_date,
        payload.substitute_teacher_id,
        payload.substitute_room ?? null,
        payload.reason,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'TIMETABLE_SUBSTITUTION_CREATED',
      module: 'Timetable',
      recordType: 'timetable_substitution',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }
}
