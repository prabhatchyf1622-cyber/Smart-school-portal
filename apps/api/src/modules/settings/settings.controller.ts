import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Put, Req } from '@nestjs/common';
import { z } from 'zod';
import { PERMISSIONS, isoDateSchema, uuidSchema } from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { SettingsService } from './settings.service';

const updateProfileSchema = z.object({
  display_name: z.string().trim().min(2).max(160).optional(),
  tagline: z.string().trim().max(240).optional(),
  address: z.string().trim().min(4).max(300).optional(),
  official_email: z.string().trim().email().optional(),
  official_phone: z.string().trim().min(5).max(30).optional(),
  board_affiliation: z.string().trim().max(120).optional(),
  affiliation_code: z.string().trim().max(60).optional()
});

const createSessionSchema = z.object({
  name: z.string().trim().min(3).max(40),
  starts_on: isoDateSchema,
  ends_on: isoDateSchema,
  activate: z.boolean().default(false)
});

const createCalendarSchema = z.object({
  session_id: uuidSchema,
  title: z.string().trim().min(2).max(140),
  event_type: z.enum(['HOLIDAY', 'WORKING_DAY', 'EXAM_WINDOW', 'EVENT', 'IMPORTANT_DATE']),
  starts_on: isoDateSchema,
  ends_on: isoDateSchema,
  description: z.string().trim().max(400).optional()
});

const upsertPolicySchema = z.object({
  policy_value: z.record(z.unknown()),
  expected_version: z.number().int().positive().optional()
});

const updatePreferencesSchema = z.object({
  date_format: z.string().trim().max(20).optional(),
  time_format: z.string().trim().max(10).optional(),
  timezone: z.string().trim().max(60).optional(),
  default_language: z.string().trim().max(10).optional(),
  notification_defaults: z.record(z.unknown()).optional()
});

@Controller('settings')
export class SettingsController {
  constructor(@Inject(SettingsService) private readonly settingsService: SettingsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SCHOOL_SUMMARY_VIEW)
  async getOverview(@Req() req: RequestWithContext) {
    return this.settingsService.getOverview(req.authUser!.schoolId);
  }

  @Patch('profile')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async updateProfile(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = updateProfileSchema.parse(body);
    return this.settingsService.updateProfile(
      req.authUser!,
      parsed,
      req.correlationId ?? 'settings-profile'
    );
  }

  @Post('sessions')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async createSession(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createSessionSchema.parse(body);
    return this.settingsService.createSession(
      req.authUser!,
      parsed,
      req.correlationId ?? 'create-session'
    );
  }

  @Post('sessions/:id/activate')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async activateSession(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.settingsService.transitionSessionState(
      req.authUser!,
      uuidSchema.parse(id),
      'ACTIVE',
      req.correlationId ?? 'activate-session'
    );
  }

  @Post('sessions/:id/close')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async closeSession(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.settingsService.transitionSessionState(
      req.authUser!,
      uuidSchema.parse(id),
      'CLOSED',
      req.correlationId ?? 'close-session'
    );
  }

  @Post('sessions/:id/archive')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async archiveSession(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.settingsService.transitionSessionState(
      req.authUser!,
      uuidSchema.parse(id),
      'ARCHIVED',
      req.correlationId ?? 'archive-session'
    );
  }

  @Post('calendar')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async createCalendar(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createCalendarSchema.parse(body);
    return this.settingsService.createCalendarEvent(
      req.authUser!,
      parsed,
      req.correlationId ?? 'calendar-create'
    );
  }

  @Delete('calendar/:id')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async archiveCalendar(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.settingsService.archiveCalendarEvent(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'calendar-archive'
    );
  }

  @Put('policies/:key')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async upsertPolicy(
    @Param('key') key: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = upsertPolicySchema.parse(body);
    return this.settingsService.upsertPolicy(
      req.authUser!,
      key,
      parsed.policy_value,
      parsed.expected_version,
      req.correlationId ?? 'policy-upsert'
    );
  }

  @Patch('preferences')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async updatePreferences(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = updatePreferencesSchema.parse(body);
    return this.settingsService.updatePreferences(
      req.authUser!,
      parsed,
      req.correlationId ?? 'preferences-update'
    );
  }
}
