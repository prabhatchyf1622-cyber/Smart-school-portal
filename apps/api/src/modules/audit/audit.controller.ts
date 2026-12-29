import { Controller, Get, HttpStatus, Inject, Query, Req } from '@nestjs/common';
import { ERROR_CODES, PERMISSIONS } from '@smart-school/contracts';
import { DomainException, RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { AuditService } from './audit.service';

@Controller()
export class AuditController {
  constructor(@Inject(AuditService) private readonly auditService: AuditService) {}

  @Get('audit-events')
  @RequirePermissions(PERMISSIONS.AUDIT_VIEW)
  async listAuditEvents(
    @Req() req: RequestWithContext,
    @Query('module') moduleName?: string,
    @Query('actor_id') actorId?: string,
    @Query('action') action?: string,
    @Query('limit') limitRaw?: string
  ) {
    const auth = req.authUser!;
    const effectiveActorId =
      auth.role === 'TEACHER' ? auth.userId : actorId;
    const limit = limitRaw ? Number(limitRaw) : 50;
    return this.auditService.listAuditEvents(auth.schoolId, {
      module: moduleName,
      actorId: effectiveActorId,
      action,
      limit: Number.isFinite(limit) ? limit : 50
    });
  }

  @Get('security-events')
  @RequirePermissions(PERMISSIONS.AUDIT_VIEW)
  async listSecurityEvents(@Req() req: RequestWithContext, @Query('limit') limitRaw?: string) {
    const auth = req.authUser!;
    if (auth.role !== 'DIRECTOR' && auth.role !== 'ADMINISTRATOR') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only Director or Administrator may inspect security events.',
        HttpStatus.FORBIDDEN
      );
    }
    const limit = limitRaw ? Number(limitRaw) : 50;
    return this.auditService.listSecurityEvents(auth.schoolId, Number.isFinite(limit) ? limit : 50);
  }
}
