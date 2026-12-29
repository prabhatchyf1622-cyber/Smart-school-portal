import { Body, Controller, Delete, Get, Inject, Param, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  PERMISSIONS,
  createTimetableEntrySchema,
  isoDateSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { TimetableService } from './timetable.service';

const createPeriodSchema = z.object({
  session_id: uuidSchema.optional(),
  period_number: z.number().int().min(1).max(20),
  label: z.string().trim().min(2).max(40),
  starts_at: z.string().regex(/^\d{2}:\d{2}$/),
  ends_at: z.string().regex(/^\d{2}:\d{2}$/),
  is_break: z.boolean().default(false)
});

const createVersionSchema = z.object({
  session_id: uuidSchema.optional(),
  title: z.string().trim().min(2).max(120),
  effective_from: isoDateSchema.optional(),
  clone_from_version_id: uuidSchema.optional()
});

const createSubstitutionSchema = z.object({
  timetable_entry_id: uuidSchema,
  substitution_date: isoDateSchema,
  substitute_teacher_id: uuidSchema,
  substitute_room: z.string().trim().max(40).optional(),
  reason: z.string().trim().min(3).max(300)
});

@Controller('timetable')
export class TimetableController {
  constructor(@Inject(TimetableService) private readonly timetableService: TimetableService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.TIMETABLE_VIEW)
  async getTimetable(
    @Req() req: RequestWithContext,
    @Query('session_id') session_id?: string,
    @Query('version_id') version_id?: string,
    @Query('section_id') section_id?: string,
    @Query('teacher_id') teacher_id?: string,
    @Query('student_id') student_id?: string,
    @Query('day_of_week') day_of_week?: string
  ) {
    return this.timetableService.getTimetable(req.authUser!, {
      session_id,
      version_id,
      section_id,
      teacher_id,
      student_id,
      day_of_week: day_of_week ? Number(day_of_week) : undefined
    });
  }

  @Post('periods')
  @RequirePermissions(PERMISSIONS.TIMETABLE_MANAGE)
  async createPeriod(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createPeriodSchema.parse(body);
    return this.timetableService.createPeriod(
      req.authUser!,
      parsed,
      req.correlationId ?? 'timetable-period'
    );
  }

  @Post('versions')
  @RequirePermissions(PERMISSIONS.TIMETABLE_MANAGE)
  async createVersion(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createVersionSchema.parse(body);
    return this.timetableService.createVersion(
      req.authUser!,
      parsed,
      req.correlationId ?? 'timetable-version'
    );
  }

  @Post('entries')
  @RequirePermissions(PERMISSIONS.TIMETABLE_MANAGE)
  async addEntry(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createTimetableEntrySchema.parse(body);
    return this.timetableService.addEntry(
      req.authUser!,
      parsed,
      req.correlationId ?? 'timetable-entry'
    );
  }

  @Delete('entries/:id')
  @RequirePermissions(PERMISSIONS.TIMETABLE_MANAGE)
  async deleteEntry(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.timetableService.deleteEntry(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'timetable-entry-delete'
    );
  }

  @Post('versions/:id/publish')
  @RequirePermissions(PERMISSIONS.TIMETABLE_PUBLISH)
  async publishVersion(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.timetableService.publishVersion(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'timetable-publish'
    );
  }

  @Post('substitutions')
  @RequirePermissions(PERMISSIONS.TIMETABLE_SUBSTITUTE)
  async createSubstitution(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createSubstitutionSchema.parse(body);
    return this.timetableService.createSubstitution(
      req.authUser!,
      parsed,
      req.correlationId ?? 'timetable-sub'
    );
  }
}
