import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import jwt from 'jsonwebtoken';
import {
  ERROR_CODES,
  PermissionCode,
  RoleCode,
  roleHasPermission
} from '@smart-school/contracts';
import { AuthenticatedContext, DomainException, RequestWithContext } from '../../common/http-envelope';
import { loadConfig } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';

export const IS_PUBLIC_KEY = 'isPublic';
export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

interface AccessTokenClaims {
  sub: string;
  school_id: string;
  sid: string;
  role: RoleCode;
  type: 'access';
}

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly config = loadConfig();

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<RequestWithContext>();
    const authHeader = req.header('authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Authentication token is required.',
        HttpStatus.UNAUTHORIZED
      );
    }

    let claims: AccessTokenClaims;
    try {
      claims = jwt.verify(token, this.config.jwtAccessSecret) as AccessTokenClaims;
      if (claims.type !== 'access') {
        throw new Error('Invalid token type');
      }
    } catch {
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Invalid or expired authentication session.',
        HttpStatus.UNAUTHORIZED
      );
    }

    // Re-validate live account status, active role, and non-revoked session on every protected request
    const userRes = await this.db.query<{
      id: string;
      school_id: string;
      email: string;
      display_name: string;
      status: string;
      role_code: RoleCode;
      session_revoked_at: string | null;
      session_expires_at: string;
      staff_id: string | null;
      student_id: string | null;
      guardian_id: string | null;
    }>(
      `SELECT
         u.id, u.school_id, u.email, u.display_name, u.status,
         ur.role_code,
         s.revoked_at AS session_revoked_at,
         s.expires_at AS session_expires_at,
         st.id AS staff_id,
         stu.id AS student_id,
         g.id AS guardian_id
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       JOIN sessions s ON s.id = $2 AND s.user_id = u.id
       LEFT JOIN staff st ON st.user_id = u.id AND st.archived_at IS NULL
       LEFT JOIN students stu ON stu.user_id = u.id AND stu.archived_at IS NULL
       LEFT JOIN guardians g ON g.user_id = u.id AND g.archived_at IS NULL
       WHERE u.id = $1 AND u.school_id = $3
       LIMIT 1`,
      [claims.sub, claims.sid, claims.school_id]
    );

    const row = userRes.rows[0];
    if (!row) {
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Session or account could not be verified.',
        HttpStatus.UNAUTHORIZED
      );
    }
    if (row.session_revoked_at || new Date(row.session_expires_at).getTime() <= Date.now()) {
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Session has been revoked or expired. Please sign in again.',
        HttpStatus.UNAUTHORIZED
      );
    }
    if (row.status !== 'ACTIVE') {
      throw new DomainException(
        ERROR_CODES.ACCOUNT_INACTIVE,
        'Account is inactive or locked.',
        HttpStatus.FORBIDDEN
      );
    }

    const authUser: AuthenticatedContext = {
      userId: row.id,
      schoolId: row.school_id,
      sessionId: claims.sid,
      role: row.role_code,
      displayName: row.display_name,
      email: row.email,
      staffId: row.staff_id,
      studentId: row.student_id,
      guardianId: row.guardian_id
    };
    req.authUser = authUser;

    const requiredPermissions =
      this.reflector.getAllAndOverride<PermissionCode[]>(REQUIRED_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass()
      ]) ?? [];

    for (const perm of requiredPermissions) {
      if (!roleHasPermission(authUser.role, perm)) {
        await this.audit.recordSecurity({
          schoolId: authUser.schoolId,
          actorId: authUser.userId,
          eventType: 'AUTHORIZATION_DENIED',
          severity: 'MEDIUM',
          ipAddress: req.ip,
          details: {
            role: authUser.role,
            required_permission: perm,
            path: req.originalUrl,
            method: req.method
          },
          correlationId: req.correlationId ?? 'unknown'
        });
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'You do not have permission to perform this action.',
          HttpStatus.FORBIDDEN
        );
      }
    }

    return true;
  }
}
