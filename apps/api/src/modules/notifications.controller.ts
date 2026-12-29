import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_STATES,
  PERMISSIONS,
  createAnnouncementSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { NotificationsService } from './notifications.service';

const transitionAnnSchema = z.object({
  status: z.enum(ANNOUNCEMENT_STATES)
});

const updateAnnSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().min(2).max(4000).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  target_audience: z.enum(ANNOUNCEMENT_AUDIENCES).optional()
});

@Controller()
export class NotificationsController {
  constructor(
    @Inject(NotificationsService) private readonly notificationsService: NotificationsService
  ) {}

  @Get('announcements')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENTS_VIEW)
  async listAnnouncements(@Req() req: RequestWithContext, @Query('status') status?: string) {
    return this.notificationsService.listAnnouncements(req.authUser!, status);
  }

  @Post('announcements')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENTS_MANAGE)
  async createAnnouncement(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createAnnouncementSchema.parse(body);
    return this.notificationsService.createAnnouncement(
      req.authUser!,
      parsed,
      req.correlationId ?? 'ann-create'
    );
  }

  @Patch('announcements/:id')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENTS_MANAGE)
  async updateAnnouncement(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateAnnSchema.parse(body);
    return this.notificationsService.updateAnnouncement(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'ann-update'
    );
  }

  @Post('announcements/:id/transition')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENTS_MANAGE)
  async transitionAnnouncement(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = transitionAnnSchema.parse(body);
    return this.notificationsService.transitionAnnouncement(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'ann-transition'
    );
  }

  @Get('notifications')
  async listNotifications(@Req() req: RequestWithContext) {
    return this.notificationsService.listMyNotifications(req.authUser!);
  }

  @Post('notifications/:id/read')
  async markRead(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.notificationsService.setNotificationReadState(
      req.authUser!,
      uuidSchema.parse(id),
      true
    );
  }

  @Post('notifications/:id/unread')
  async markUnread(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.notificationsService.setNotificationReadState(
      req.authUser!,
      uuidSchema.parse(id),
      false
    );
  }

  @Get('notifications/sandbox-log')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENTS_MANAGE)
  async getSandboxLog(@Req() req: RequestWithContext) {
    return this.notificationsService.listSandboxDispatchLog(req.authUser!.schoolId);
  }
}
