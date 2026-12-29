import crypto from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { ERROR_CODES, ROLE_PERMISSION_MAP, RoleCode } from '@smart-school/contracts';
import { RateLimiterService } from '../../cache/rate-limiter.service';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { loadConfig } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { hashPassword, sha256Hex, verifyPassword } from './password.util';

@Injectable()
export class AuthService {
  private readonly config = loadConfig();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(RateLimiterService) private readonly rateLimiter: RateLimiterService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  private signAccessToken(payload: {
    userId: string;
    schoolId: string;
    sessionId: string;
    role: RoleCode;
  }): string {
    return jwt.sign(
      {
        sub: payload.userId,
        school_id: payload.schoolId,
        sid: payload.sessionId,
        role: payload.role,
        type: 'access'
      },
      this.config.jwtAccessSecret,
      { expiresIn: this.config.accessTokenTtlSeconds }
    );
  }

  async login(input: {
    identifier: string;
    password: string;
    schoolCode?: string;
    deviceId?: string;
    ipAddress?: string;
    userAgent?: string;
    correlationId: string;
  }) {
    const rateKey = `login:${(input.ipAddress ?? 'unknown').toLowerCase()}:${input.identifier.toLowerCase()}`;
    const rate = this.rateLimiter.consume(rateKey, 12, 60);
    if (!rate.allowed) {
      await this.audit.recordSecurity({
        eventType: 'LOGIN_RATE_LIMITED',
        severity: 'HIGH',
        ipAddress: input.ipAddress,
        details: { identifier: input.identifier },
        correlationId: input.correlationId
      });
      throw new DomainException(
        ERROR_CODES.RATE_LIMITED,
        `Too many login attempts. Retry after ${rate.retryAfterSeconds} seconds.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const params: unknown[] = [input.identifier.toLowerCase()];
    let schoolFilter = '';
    if (input.schoolCode) {
      schoolFilter = 'AND sc.code = $2';
      params.push(input.schoolCode);
    }

    const res = await this.db.query<{
      id: string;
      school_id: string;
      school_code: string;
      school_name: string;
      email: string;
      display_name: string;
      password_hash: string;
      status: string;
      failed_login_count: number;
      locked_until: string | null;
      role_code: RoleCode;
    }>(
      `SELECT
         u.id, u.school_id, sc.code AS school_code, sc.name AS school_name,
         u.email, u.display_name, u.password_hash, u.status,
         u.failed_login_count, u.locked_until, ur.role_code
       FROM users u
       JOIN schools sc ON sc.id = u.school_id
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE (LOWER(u.email) = $1 OR u.phone = $1)
         ${schoolFilter}
         AND u.archived_at IS NULL
       LIMIT 1`,
      params
    );

    const user = res.rows[0];
    if (!user) {
      await this.audit.recordSecurity({
        eventType: 'LOGIN_FAILED_UNKNOWN_USER',
        severity: 'LOW',
        ipAddress: input.ipAddress,
        details: { identifier: input.identifier },
        correlationId: input.correlationId
      });
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Invalid credentials.',
        HttpStatus.UNAUTHORIZED
      );
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      await this.audit.recordSecurity({
        schoolId: user.school_id,
        actorId: user.id,
        eventType: 'LOGIN_ATTEMPT_LOCKED_ACCOUNT',
        severity: 'MEDIUM',
        ipAddress: input.ipAddress,
        details: { locked_until: user.locked_until },
        correlationId: input.correlationId
      });
      throw new DomainException(
        ERROR_CODES.ACCOUNT_INACTIVE,
        'Account is temporarily locked due to repeated failed attempts.',
        HttpStatus.FORBIDDEN
      );
    }

    if (user.status !== 'ACTIVE') {
      throw new DomainException(
        ERROR_CODES.ACCOUNT_INACTIVE,
        'Account is inactive or archived. Contact your school administrator.',
        HttpStatus.FORBIDDEN
      );
    }

    const valid = await verifyPassword(input.password, user.password_hash);
    if (!valid) {
      const nextCount = Number(user.failed_login_count) + 1;
      const shouldLock = nextCount >= 5;
      await this.db.query(
        `UPDATE users
         SET failed_login_count = $2,
             locked_until = CASE WHEN $3 THEN NOW() + INTERVAL '15 minutes' ELSE locked_until END,
             updated_at = NOW()
         WHERE id = $1`,
        [user.id, nextCount, shouldLock]
      );
      await this.audit.recordSecurity({
        schoolId: user.school_id,
        actorId: user.id,
        eventType: shouldLock ? 'ACCOUNT_LOCKED_SUSPICIOUS_ATTEMPTS' : 'LOGIN_FAILED_BAD_PASSWORD',
        severity: shouldLock ? 'HIGH' : 'MEDIUM',
        ipAddress: input.ipAddress,
        details: { failed_login_count: nextCount },
        correlationId: input.correlationId
      });
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Invalid credentials.',
        HttpStatus.UNAUTHORIZED
      );
    }

    const rawRefresh = crypto.randomBytes(48).toString('hex');
    const refreshHash = sha256Hex(rawRefresh);
    const expiresAt = new Date(Date.now() + this.config.refreshTokenTtlSeconds * 1000);
    const deviceId = input.deviceId ?? 'web-browser';

    const sessionId = await this.db.transaction(async (tx) => {
      await tx.query(
        `UPDATE users
         SET failed_login_count = 0, locked_until = NULL, last_login_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [user.id]
      );
      const sessRes = await tx.query<{ id: string }>(
        `INSERT INTO sessions (school_id, user_id, refresh_hash, device_id, ip_address, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          user.school_id,
          user.id,
          refreshHash,
          deviceId,
          input.ipAddress ?? null,
          input.userAgent ?? null,
          expiresAt.toISOString()
        ]
      );
      const sid = sessRes.rows[0]!.id;
      await this.audit.recordAudit(
        {
          schoolId: user.school_id,
          actorId: user.id,
          actorRole: user.role_code,
          action: 'AUTH_LOGIN',
          module: 'Identity',
          recordType: 'session',
          recordId: sid,
          updatedSummary: { device_id: deviceId },
          correlationId: input.correlationId
        },
        tx
      );
      return sid;
    });

    const accessToken = this.signAccessToken({
      userId: user.id,
      schoolId: user.school_id,
      sessionId,
      role: user.role_code
    });

    return {
      access_token: accessToken,
      refresh_token: rawRefresh,
      token_type: 'Bearer',
      expires_in: this.config.accessTokenTtlSeconds,
      user: {
        id: user.id,
        school_id: user.school_id,
        school_code: user.school_code,
        school_name: user.school_name,
        email: user.email,
        display_name: user.display_name,
        role: user.role_code,
        permissions: ROLE_PERMISSION_MAP[user.role_code]
      }
    };
  }

  async refresh(refreshToken: string, correlationId: string) {
    const hash = sha256Hex(refreshToken);
    const res = await this.db.query<{
      session_id: string;
      user_id: string;
      school_id: string;
      device_id: string;
      expires_at: string;
      revoked_at: string | null;
      status: string;
      role_code: RoleCode;
    }>(
      `SELECT
         s.id AS session_id, s.user_id, s.school_id, s.device_id,
         s.expires_at, s.revoked_at, u.status, ur.role_code
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE s.refresh_hash = $1
       LIMIT 1`,
      [hash]
    );

    const row = res.rows[0];
    if (!row || row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) {
      if (row?.revoked_at) {
        await this.audit.recordSecurity({
          schoolId: row.school_id,
          actorId: row.user_id,
          eventType: 'REVOKED_REFRESH_TOKEN_REUSE',
          severity: 'HIGH',
          details: { session_id: row.session_id },
          correlationId
        });
      }
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Refresh token is invalid or expired.',
        HttpStatus.UNAUTHORIZED
      );
    }
    if (row.status !== 'ACTIVE') {
      throw new DomainException(
        ERROR_CODES.ACCOUNT_INACTIVE,
        'Account is no longer active.',
        HttpStatus.FORBIDDEN
      );
    }

    const nextRawRefresh = crypto.randomBytes(48).toString('hex');
    const nextRefreshHash = sha256Hex(nextRawRefresh);
    const nextExpiresAt = new Date(Date.now() + this.config.refreshTokenTtlSeconds * 1000);

    const nextSessionId = await this.db.transaction(async (tx) => {
      await tx.query('UPDATE sessions SET revoked_at = NOW() WHERE id = $1', [row.session_id]);
      const inserted = await tx.query<{ id: string }>(
        `INSERT INTO sessions (school_id, user_id, refresh_hash, device_id, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [row.school_id, row.user_id, nextRefreshHash, row.device_id, nextExpiresAt.toISOString()]
      );
      return inserted.rows[0]!.id;
    });

    const accessToken = this.signAccessToken({
      userId: row.user_id,
      schoolId: row.school_id,
      sessionId: nextSessionId,
      role: row.role_code
    });

    return {
      access_token: accessToken,
      refresh_token: nextRawRefresh,
      token_type: 'Bearer',
      expires_in: this.config.accessTokenTtlSeconds
    };
  }

  async logout(auth: AuthenticatedContext, correlationId: string) {
    await this.db.query('UPDATE sessions SET revoked_at = NOW() WHERE id = $1 AND user_id = $2', [
      auth.sessionId,
      auth.userId
    ]);
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'AUTH_LOGOUT',
      module: 'Identity',
      recordType: 'session',
      recordId: auth.sessionId,
      correlationId
    });
    return { logged_out: true };
  }

  async revokeAllSessions(auth: AuthenticatedContext, correlationId: string) {
    await this.db.query(
      'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
      [auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'AUTH_REVOKE_ALL_SESSIONS',
      module: 'Identity',
      recordType: 'user',
      recordId: auth.userId,
      correlationId
    });
    return { revoked_all: true };
  }

  async changePassword(
    auth: AuthenticatedContext,
    currentPassword: string,
    newPassword: string,
    correlationId: string
  ) {
    const res = await this.db.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1 AND school_id = $2',
      [auth.userId, auth.schoolId]
    );
    const row = res.rows[0];
    if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Current password is incorrect.',
        HttpStatus.UNAUTHORIZED
      );
    }
    if (newPassword.length < 8) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'New password must be at least 8 characters.',
        HttpStatus.BAD_REQUEST,
        'new_password'
      );
    }
    const nextHash = await hashPassword(newPassword);
    await this.db.transaction(async (tx) => {
      await tx.query(
        'UPDATE users SET password_hash = $2, must_reset_password = FALSE, updated_at = NOW() WHERE id = $1',
        [auth.userId, nextHash]
      );
      await tx.query(
        'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL',
        [auth.userId, auth.sessionId]
      );
      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'AUTH_PASSWORD_CHANGED',
          module: 'Identity',
          recordType: 'user',
          recordId: auth.userId,
          correlationId
        },
        tx
      );
    });
    return { password_updated: true };
  }

  async getMe(auth: AuthenticatedContext) {
    const profileRes = await this.db.query(
      `SELECT sp.*, s.is_demo, s.code AS school_code
       FROM school_profiles sp
       JOIN schools s ON s.id = sp.school_id
       WHERE sp.school_id = $1`,
      [auth.schoolId]
    );
    const sessionRes = await this.db.query(
      `SELECT id, name, starts_on, ends_on, state
       FROM academic_sessions
       WHERE school_id = $1 AND state = 'ACTIVE' AND archived_at IS NULL
       LIMIT 1`,
      [auth.schoolId]
    );

    const activeSessionsRes = await this.db.query(
      `SELECT id, device_id, created_at, expires_at
       FROM sessions
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [auth.userId]
    );

    let teacherScopes: unknown[] = [];
    if (auth.staffId) {
      const assignRes = await this.db.query(
        `SELECT ta.id, ta.assignment_type, ta.section_id, sec.name AS section_name,
                c.id AS class_id, c.name AS class_name, ta.subject_id, sub.name AS subject_name
         FROM teacher_assignments ta
         JOIN sections sec ON sec.id = ta.section_id
         JOIN classes c ON c.id = sec.class_id
         LEFT JOIN subjects sub ON sub.id = ta.subject_id
         WHERE ta.staff_id = $1 AND ta.is_active = TRUE`,
        [auth.staffId]
      );
      teacherScopes = assignRes.rows;
    }

    let linkedStudents: unknown[] = [];
    if (auth.guardianId) {
      const linkRes = await this.db.query(
        `SELECT gsl.id AS link_id, gsl.relationship, gsl.state,
                st.id AS student_id, st.student_number, st.display_name
         FROM guardian_student_links gsl
         JOIN students st ON st.id = gsl.student_id
         WHERE gsl.guardian_id = $1 AND gsl.state = 'ACTIVE' AND st.archived_at IS NULL`,
        [auth.guardianId]
      );
      linkedStudents = linkRes.rows;
    }

    return {
      user: {
        id: auth.userId,
        school_id: auth.schoolId,
        email: auth.email,
        display_name: auth.displayName,
        role: auth.role,
        staff_id: auth.staffId ?? null,
        student_id: auth.studentId ?? null,
        guardian_id: auth.guardianId ?? null,
        permissions: ROLE_PERMISSION_MAP[auth.role]
      },
      school: profileRes.rows[0] ?? null,
      active_academic_session: sessionRes.rows[0] ?? null,
      teacher_assignments: teacherScopes,
      linked_children: linkedStudents,
      active_sessions: activeSessionsRes.rows
    };
  }
}
