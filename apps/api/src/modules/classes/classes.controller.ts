import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  PERMISSIONS,
  RECORD_STATUSES,
  createClassSchema,
  createSectionSchema,
  createSubjectSchema,
  enrollStudentSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { ClassesService } from './classes.service';

const statusSchema = z.object({ status: z.enum(RECORD_STATUSES) });

const updateClassSchema = createClassSchema.partial();

const updateSectionSchema = z.object({
  name: z.string().trim().min(1).max(30).optional(),
  capacity: z.number().int().min(1).max(200).optional()
});

const updateSubjectSchema = createSubjectSchema.partial();

const assignTeacherSchema = z.object({
  session_id: uuidSchema,
  staff_id: uuidSchema,
  section_id: uuidSchema,
  subject_id: uuidSchema.optional(),
  assignment_type: z.enum(['CLASS_TEACHER', 'SUBJECT_TEACHER'])
});

const transferSchema = z.object({
  student_id: uuidSchema,
  session_id: uuidSchema,
  target_section_id: uuidSchema,
  roll_number: z.string().trim().max(20).optional()
});

const promoteSchema = z.object({
  from_session_id: uuidSchema,
  to_session_id: uuidSchema,
  target_section_id: uuidSchema,
  student_ids: z.array(uuidSchema).min(1)
});

@Controller()
export class ClassesController {
  constructor(@Inject(ClassesService) private readonly classesService: ClassesService) {}

  @Get('classes/overview')
  @RequirePermissions(PERMISSIONS.CLASSES_VIEW)
  async overview(@Req() req: RequestWithContext, @Query('session_id') sessionId?: string) {
    return this.classesService.getOverview(req.authUser!, sessionId);
  }

  @Post('classes')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async createClass(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createClassSchema.parse(body);
    return this.classesService.createClass(req.authUser!, parsed, req.correlationId ?? 'class-create');
  }

  @Patch('classes/:id')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async updateClass(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateClassSchema.parse(body);
    return this.classesService.updateClass(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'class-update'
    );
  }

  @Patch('classes/:id/status')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async updateClassStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = statusSchema.parse(body);
    return this.classesService.updateClassStatus(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'class-status'
    );
  }

  @Post('sections')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async createSection(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createSectionSchema.parse(body);
    return this.classesService.createSection(
      req.authUser!,
      parsed,
      req.correlationId ?? 'section-create'
    );
  }

  @Patch('sections/:id')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async updateSection(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateSectionSchema.parse(body);
    return this.classesService.updateSection(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'section-update'
    );
  }

  @Patch('sections/:id/status')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async updateSectionStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = statusSchema.parse(body);
    return this.classesService.updateSectionStatus(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'section-status'
    );
  }

  @Post('subjects')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async createSubject(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createSubjectSchema.parse(body);
    return this.classesService.createSubject(
      req.authUser!,
      parsed,
      req.correlationId ?? 'subject-create'
    );
  }

  @Patch('subjects/:id')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async updateSubject(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateSubjectSchema.parse(body);
    return this.classesService.updateSubject(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'subject-update'
    );
  }

  @Patch('subjects/:id/status')
  @RequirePermissions(PERMISSIONS.CLASSES_MANAGE)
  async updateSubjectStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = statusSchema.parse(body);
    return this.classesService.updateSubjectStatus(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'subject-status'
    );
  }

  @Post('allocations/teachers')
  @RequirePermissions(PERMISSIONS.ALLOCATIONS_MANAGE)
  async assignTeacher(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = assignTeacherSchema.parse(body);
    return this.classesService.assignTeacher(
      req.authUser!,
      parsed,
      req.correlationId ?? 'assign-teacher'
    );
  }

  @Post('allocations/students/enroll')
  @RequirePermissions(PERMISSIONS.ALLOCATIONS_MANAGE)
  async enrollStudent(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = enrollStudentSchema.parse(body);
    return this.classesService.enrollStudent(
      req.authUser!,
      parsed,
      req.correlationId ?? 'enroll-student'
    );
  }

  @Post('allocations/students/transfer')
  @RequirePermissions(PERMISSIONS.ALLOCATIONS_MANAGE)
  async transferStudent(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = transferSchema.parse(body);
    return this.classesService.transferStudentSection(
      req.authUser!,
      parsed,
      req.correlationId ?? 'transfer-student'
    );
  }

  @Post('promotions')
  @RequirePermissions(PERMISSIONS.PROMOTIONS_EXECUTE)
  async promoteStudents(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = promoteSchema.parse(body);
    return this.classesService.promoteStudents(
      req.authUser!,
      parsed,
      req.correlationId ?? 'promote-students'
    );
  }
}
