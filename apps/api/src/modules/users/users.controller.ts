import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  ACCOUNT_STATUSES,
  PERMISSIONS,
  ROLE_CODES,
  ROLE_PERMISSION_MAP,
  createUserSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { UsersService } from './users.service';

const updateStatusSchema = z.object({
  status: z.enum(ACCOUNT_STATUSES)
});

const resetPasswordSchema = z.object({
  new_password: z.string().min(8).max(128)
});

@Controller('users')
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}

  @Get('roles')
  @RequirePermissions(PERMISSIONS.USERS_VIEW)
  listRoles() {
    return ROLE_CODES.map((role_code) => ({
      role_code,
      singleton_per_school: role_code === 'DIRECTOR' || role_code === 'ADMINISTRATOR',
      permissions: ROLE_PERMISSION_MAP[role_code]
    }));
  }

  @Get()
  @RequirePermissions(PERMISSIONS.USERS_VIEW)
  async list(
    @Req() req: RequestWithContext,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('q') q?: string
  ) {
    return this.usersService.listUsers(req.authUser!.schoolId, { role, status, q });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  async create(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createUserSchema.parse(body);
    return this.usersService.createUser(req.authUser!, parsed, req.correlationId ?? 'user-create');
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  async updateStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateStatusSchema.parse(body);
    return this.usersService.updateUserStatus(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'user-status'
    );
  }

  @Post(':id/reset-password')
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  async resetPassword(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = resetPasswordSchema.parse(body);
    return this.usersService.adminResetPassword(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.new_password,
      req.correlationId ?? 'user-pw-reset'
    );
  }

  @Post(':id/sessions/revoke')
  @RequirePermissions(PERMISSIONS.USERS_MANAGE)
  async revokeSessions(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.usersService.revokeUserSessions(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'user-revoke-sessions'
    );
  }
}
