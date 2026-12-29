import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AccountStatus,
  ERROR_CODES,
  RoleCode,
  SINGLETON_ROLE_CODES
} from '@smart-school/contracts';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { hashPassword } from '../auth/password.util';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listUsers(
    schoolId: string,
    filters: { role?: string; status?: string; q?: string } = {}
  ) {
    const clauses = ['u.school_id = $1'];
    const params: unknown[] = [schoolId];
    let idx = 2;

    if (filters.role) {
      clauses.push(`ur.role_code = $${idx++}`);
      params.push(filters.role);
    }
    if (filters.status) {
      clauses.push(`u.status = $${idx++}`);
      params.push(filters.status);
    }
    if (filters.q) {
      clauses.push(`(u.display_name ILIKE $${idx} OR u.email ILIKE $${idx})`);
      params.push(`%${filters.q}%`);
      idx++;
    }

    const res = await this.db.query(
      `SELECT u.id, u.school_id, u.email, u.phone, u.display_name, u.status,
              u.last_login_at, u.must_reset_password, u.created_at, u.archived_at,
              ur.role_code AS role,
              st.id AS staff_id, stu.id AS student_id, g.id AS guardian_id
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       LEFT JOIN staff st ON st.user_id = u.id
       LEFT JOIN students stu ON stu.user_id = u.id
       LEFT JOIN guardians g ON g.user_id = u.id
       WHERE ${clauses.join(' AND ')}
       ORDER BY u.created_at DESC`,
      params
    );
    return res.rows;
  }

  async createUser(
    auth: AuthenticatedContext,
    payload: {
      email: string;
      phone?: string;
      display_name: string;
      role_code: RoleCode;
      password: string;
      staff_id?: string;
      student_id?: string;
      guardian_id?: string;
    },
    correlationId: string
  ) {
    if (SINGLETON_ROLE_CODES.includes(payload.role_code)) {
      const existingSingleton = await this.db.query<{ id: string }>(
        `SELECT id FROM user_roles
         WHERE school_id = $1 AND role_code = $2 AND is_active = TRUE
         LIMIT 1`,
        [auth.schoolId, payload.role_code]
      );
      if (existingSingleton.rows[0]) {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          `Exactly one active ${payload.role_code} account is permitted per school.`,
          HttpStatus.CONFLICT,
          'role_code'
        );
      }
    }

    if (payload.role_code === 'DIRECTOR' && auth.role !== 'DIRECTOR') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only Director governance may provision a Director account.',
        HttpStatus.FORBIDDEN
      );
    }

    const passwordHash = await hashPassword(payload.password);

    return this.db.transaction(async (tx) => {
      const roleRes = await tx.query<{ id: string }>('SELECT id FROM roles WHERE code = $1', [
        payload.role_code
      ]);
      const roleId = roleRes.rows[0]?.id;
      if (!roleId) {
        throw new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          'Unsupported role code.',
          HttpStatus.BAD_REQUEST,
          'role_code'
        );
      }

      const userRes = await tx.query<{ id: string; email: string; display_name: string; status: string }>(
        `INSERT INTO users (school_id, email, phone, display_name, password_hash, status, created_by)
         VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6)
         RETURNING id, school_id, email, phone, display_name, status, created_at`,
        [
          auth.schoolId,
          payload.email.toLowerCase(),
          payload.phone ?? null,
          payload.display_name,
          passwordHash,
          auth.userId
        ]
      );
      const user = userRes.rows[0]!;

      await tx.query(
        `INSERT INTO user_roles (school_id, user_id, role_id, role_code, is_active, assigned_by)
         VALUES ($1, $2, $3, $4, TRUE, $5)`,
        [auth.schoolId, user.id, roleId, payload.role_code, auth.userId]
      );

      if (payload.staff_id) {
        const staffLink = await tx.query(
          `UPDATE staff SET user_id = $1, updated_at = NOW()
           WHERE id = $2 AND school_id = $3 AND user_id IS NULL
           RETURNING id`,
          [user.id, payload.staff_id, auth.schoolId]
        );
        if (!staffLink.rows[0]) {
          throw new DomainException(
            ERROR_CODES.CONFLICT,
            'Target staff record was not found or already has an active user account.',
            HttpStatus.CONFLICT,
            'staff_id'
          );
        }
      }

      if (payload.student_id) {
        const stuLink = await tx.query(
          `UPDATE students SET user_id = $1, updated_at = NOW()
           WHERE id = $2 AND school_id = $3 AND user_id IS NULL
           RETURNING id`,
          [user.id, payload.student_id, auth.schoolId]
        );
        if (!stuLink.rows[0]) {
          throw new DomainException(
            ERROR_CODES.CONFLICT,
            'Target student record was not found or already has an account.',
            HttpStatus.CONFLICT,
            'student_id'
          );
        }
      }

      if (payload.guardian_id) {
        const gLink = await tx.query(
          `UPDATE guardians SET user_id = $1, updated_at = NOW()
           WHERE id = $2 AND school_id = $3 AND user_id IS NULL
           RETURNING id`,
          [user.id, payload.guardian_id, auth.schoolId]
        );
        if (!gLink.rows[0]) {
          throw new DomainException(
            ERROR_CODES.CONFLICT,
            'Target guardian record was not found or already has an account.',
            HttpStatus.CONFLICT,
            'guardian_id'
          );
        }
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'USER_ACCOUNT_CREATED',
          module: 'User Management',
          recordType: 'user',
          recordId: user.id,
          updatedSummary: { email: user.email, role: payload.role_code },
          correlationId
        },
        tx
      );

      return { ...user, role: payload.role_code };
    });
  }

  async updateUserStatus(
    auth: AuthenticatedContext,
    targetUserId: string,
    status: AccountStatus,
    correlationId: string
  ) {
    if (auth.userId === targetUserId && status !== 'ACTIVE') {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'You cannot deactivate or archive your own active session account.',
        HttpStatus.BAD_REQUEST
      );
    }

    const targetRes = await this.db.query<{ id: string; status: string; role_code: RoleCode }>(
      `SELECT u.id, u.status, ur.role_code
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE u.id = $1 AND u.school_id = $2`,
      [targetUserId, auth.schoolId]
    );
    const target = targetRes.rows[0];
    if (!target) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'User account not found.', HttpStatus.NOT_FOUND);
    }

    if (target.role_code === 'DIRECTOR' && auth.role !== 'DIRECTOR') {
      await this.audit.recordSecurity({
        schoolId: auth.schoolId,
        actorId: auth.userId,
        eventType: 'ADMIN_ATTEMPTED_DIRECTOR_ACCOUNT_CHANGE',
        severity: 'HIGH',
        details: { target_user_id: targetUserId, attempted_status: status },
        correlationId
      });
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Administrator cannot modify or deactivate the Director account.',
        HttpStatus.FORBIDDEN
      );
    }

    return this.db.transaction(async (tx) => {
      const updated = await tx.query(
        `UPDATE users
         SET status = $3,
             locked_until = CASE WHEN $3 = 'ACTIVE' THEN NULL ELSE locked_until END,
             failed_login_count = CASE WHEN $3 = 'ACTIVE' THEN 0 ELSE failed_login_count END,
             archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
             updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING id, email, display_name, status, archived_at`,
        [targetUserId, auth.schoolId, status]
      );

      if (status !== 'ACTIVE') {
        await tx.query(
          'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
          [targetUserId]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `USER_STATUS_${status}`,
          module: 'User Management',
          recordType: 'user',
          recordId: targetUserId,
          previousSummary: { status: target.status },
          updatedSummary: { status },
          correlationId
        },
        tx
      );

      return updated.rows[0];
    });
  }

  async adminResetPassword(
    auth: AuthenticatedContext,
    targetUserId: string,
    newPassword: string,
    correlationId: string
  ) {
    const targetRes = await this.db.query<{ id: string; role_code: RoleCode }>(
      `SELECT u.id, ur.role_code
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE u.id = $1 AND u.school_id = $2`,
      [targetUserId, auth.schoolId]
    );
    const target = targetRes.rows[0];
    if (!target) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'User account not found.', HttpStatus.NOT_FOUND);
    }
    if (target.role_code === 'DIRECTOR' && auth.role !== 'DIRECTOR') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Administrator cannot reset the Director password.',
        HttpStatus.FORBIDDEN
      );
    }

    const nextHash = await hashPassword(newPassword);
    await this.db.transaction(async (tx) => {
      await tx.query(
        `UPDATE users
         SET password_hash = $2, must_reset_password = TRUE, failed_login_count = 0, locked_until = NULL, updated_at = NOW()
         WHERE id = $1`,
        [targetUserId, nextHash]
      );
      await tx.query(
        'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
        [targetUserId]
      );
      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'USER_PASSWORD_ADMIN_RESET',
          module: 'User Management',
          recordType: 'user',
          recordId: targetUserId,
          correlationId
        },
        tx
      );
    });
    return { password_reset: true };
  }

  async revokeUserSessions(auth: AuthenticatedContext, targetUserId: string, correlationId: string) {
    const targetRes = await this.db.query<{ role_code: RoleCode }>(
      `SELECT ur.role_code FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE u.id = $1 AND u.school_id = $2`,
      [targetUserId, auth.schoolId]
    );
    if (!targetRes.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'User not found.', HttpStatus.NOT_FOUND);
    }
    if (targetRes.rows[0].role_code === 'DIRECTOR' && auth.role !== 'DIRECTOR') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Administrator cannot revoke Director sessions.',
        HttpStatus.FORBIDDEN
      );
    }
    await this.db.query(
      'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND school_id = $2 AND revoked_at IS NULL',
      [targetUserId, auth.schoolId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'USER_SESSIONS_REVOKED',
      module: 'User Management',
      recordType: 'user',
      recordId: targetUserId,
      correlationId
    });
    return { revoked: true };
  }
}
