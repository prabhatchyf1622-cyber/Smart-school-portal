import { Body, Controller, Get, Inject, Param, Post, Query, Req } from '@nestjs/common';
import {
  PERMISSIONS,
  createApprovalRequestSchema,
  decideApprovalSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { GovernanceService } from './governance.service';

@Controller('approvals')
export class GovernanceController {
  constructor(@Inject(GovernanceService) private readonly governanceService: GovernanceService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.APPROVALS_VIEW)
  async list(
    @Req() req: RequestWithContext,
    @Query('state') state?: string,
    @Query('category') category?: string
  ) {
    return this.governanceService.listApprovals(req.authUser!, { state, category });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.APPROVALS_VIEW)
  async create(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createApprovalRequestSchema.parse(body);
    return this.governanceService.createApprovalRequest(
      req.authUser!,
      parsed,
      req.correlationId ?? 'approval-create'
    );
  }

  @Post(':id/decide')
  @RequirePermissions(PERMISSIONS.APPROVALS_DECIDE_ADMIN)
  async decide(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = decideApprovalSchema.parse(body);
    return this.governanceService.decideApproval(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'approval-decide'
    );
  }
}
