import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  FAMILY_LINK_STATES,
  PERMISSIONS,
  RECORD_STATUSES,
  createGuardianSchema,
  createStudentSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { StudentsService } from './students.service';

const updateStudentSchema = createStudentSchema.partial().extend({
  expected_version: z.number().int().positive().optional()
});

const statusSchema = z.object({
  status: z.enum(RECORD_STATUSES)
});

const requestLinkSchema = z.object({
  guardian_id: uuidSchema.optional(),
  student_id: uuidSchema.optional(),
  student_number: z.string().trim().min(2).max(40).optional(),
  relationship: z.string().trim().min(2).max(40).default('PARENT'),
  verification_note: z.string().trim().max(300).optional()
});

const updateLinkStateSchema = z.object({
  state: z.enum(FAMILY_LINK_STATES),
  note: z.string().trim().max(300).optional()
});

@Controller()
export class StudentsController {
  constructor(@Inject(StudentsService) private readonly studentsService: StudentsService) {}

  @Get('students')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  async listStudents(
    @Req() req: RequestWithContext,
    @Query('status') status?: string,
    @Query('section_id') section_id?: string,
    @Query('class_id') class_id?: string,
    @Query('q') q?: string
  ) {
    return this.studentsService.listStudents(req.authUser!, { status, section_id, class_id, q });
  }

  @Get('students/:id')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  async getStudent(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.studentsService.getStudentDetail(req.authUser!, uuidSchema.parse(id));
  }

  @Post('students')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  async createStudent(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createStudentSchema.parse(body);
    return this.studentsService.createStudent(
      req.authUser!,
      parsed,
      req.correlationId ?? 'student-create'
    );
  }

  @Patch('students/:id')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  async updateStudent(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateStudentSchema.parse(body);
    return this.studentsService.updateStudent(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'student-update'
    );
  }

  @Patch('students/:id/status')
  @RequirePermissions(PERMISSIONS.STUDENTS_ARCHIVE)
  async updateStudentStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = statusSchema.parse(body);
    return this.studentsService.updateStudentStatus(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'student-status'
    );
  }

  @Get('guardians')
  @RequirePermissions(PERMISSIONS.GUARDIANS_MANAGE)
  async listGuardians(@Req() req: RequestWithContext) {
    return this.studentsService.listGuardians(req.authUser!);
  }

  @Post('guardians')
  @RequirePermissions(PERMISSIONS.GUARDIANS_MANAGE)
  async createGuardian(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createGuardianSchema.parse(body);
    return this.studentsService.createGuardian(
      req.authUser!,
      parsed,
      req.correlationId ?? 'guardian-create'
    );
  }

  @Patch('guardians/:id')
  @RequirePermissions(PERMISSIONS.GUARDIANS_MANAGE)
  async updateGuardian(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = createGuardianSchema.partial().parse(body);
    return this.studentsService.updateGuardian(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'guardian-update'
    );
  }

  @Get('family-links')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  async listFamilyLinks(@Req() req: RequestWithContext, @Query('state') state?: string) {
    return this.studentsService.listFamilyLinks(req.authUser!, state);
  }

  @Post('family-links')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  async requestFamilyLink(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = requestLinkSchema.parse(body);
    return this.studentsService.requestFamilyLink(
      req.authUser!,
      parsed,
      req.correlationId ?? 'family-link-request'
    );
  }

  @Patch('family-links/:id/state')
  @RequirePermissions(PERMISSIONS.FAMILY_LINK_VERIFY)
  async updateFamilyLinkState(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateLinkStateSchema.parse(body);
    return this.studentsService.updateFamilyLinkState(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.state,
      parsed.note,
      req.correlationId ?? 'family-link-state'
    );
  }
}
