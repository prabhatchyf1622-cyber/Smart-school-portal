import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  PERMISSIONS,
  PUBLICATION_STATES,
  attendanceCorrectionRequestSchema,
  createAssignmentSchema,
  createHomeworkSchema,
  isoDateSchema,
  submitAssignmentSchema,
  submitAttendanceSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { AcademicService } from './academic.service';

const decideCorrectionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  remarks: z.string().trim().min(2).max(400)
});

const classRegisterSchema = z.object({
  section_id: uuidSchema,
  subject_id: uuidSchema,
  session_id: uuidSchema.optional(),
  entry_date: isoDateSchema,
  topics_covered: z.string().trim().min(2).max(400),
  classwork_summary: z.string().trim().min(2).max(2000),
  homework_id: uuidSchema.optional()
});

const submitAssignmentExtendedSchema = submitAssignmentSchema.extend({
  student_id: uuidSchema.optional()
});

const gradeSubmissionSchema = z.object({
  marks_awarded: z.number().min(0).max(1000),
  teacher_feedback: z.string().trim().min(1).max(2000),
  state: z.enum(['GRADED', 'RETURNED', 'CORRECTION_REQUIRED']).default('GRADED'),
  release_feedback: z.boolean().default(true)
});

const studyMaterialSchema = z.object({
  section_id: uuidSchema,
  subject_id: uuidSchema,
  session_id: uuidSchema,
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional(),
  file_id: uuidSchema.optional(),
  publish_now: z.boolean().default(true)
});

const updateHomeworkSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  instructions: z.string().trim().min(2).max(3000).optional(),
  due_at: z.string().datetime().optional(),
  publication_state: z.enum(PUBLICATION_STATES).optional()
});

const updateAssignmentSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  instructions: z.string().trim().min(2).max(3000).optional(),
  max_marks: z.number().min(1).max(1000).optional(),
  due_at: z.string().datetime().optional(),
  allow_late_submission: z.boolean().optional(),
  state: z.enum(PUBLICATION_STATES).optional()
});

const updateStudyMaterialSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(2000).optional(),
  file_id: uuidSchema.optional(),
  publication_state: z.enum(PUBLICATION_STATES).optional()
});

@Controller()
export class AcademicController {
  constructor(@Inject(AcademicService) private readonly academicService: AcademicService) {}

  @Get('attendance')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_VIEW)
  async getAttendance(
    @Req() req: RequestWithContext,
    @Query('date') date?: string,
    @Query('section_id') section_id?: string,
    @Query('student_id') student_id?: string
  ) {
    return this.academicService.getAttendance(req.authUser!, { date, section_id, student_id });
  }

  @Post('attendance/submit')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_RECORD)
  async submitAttendance(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = submitAttendanceSchema.parse(body);
    return this.academicService.submitAttendance(
      req.authUser!,
      parsed,
      req.correlationId ?? 'att-submit'
    );
  }

  @Post('attendance/corrections')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_VIEW)
  async requestCorrection(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = attendanceCorrectionRequestSchema.parse(body);
    return this.academicService.requestAttendanceCorrection(
      req.authUser!,
      parsed,
      req.correlationId ?? 'att-corr-req'
    );
  }

  @Post('attendance/corrections/:id/decide')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_CORRECT)
  async decideCorrection(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = decideCorrectionSchema.parse(body);
    return this.academicService.decideAttendanceCorrection(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.decision,
      parsed.remarks,
      req.correlationId ?? 'att-corr-decide'
    );
  }

  @Get('class-register')
  @RequirePermissions(PERMISSIONS.REGISTER_VIEW)
  async listRegister(@Req() req: RequestWithContext, @Query('section_id') sectionId?: string) {
    return this.academicService.listClassRegister(req.authUser!, sectionId);
  }

  @Post('class-register')
  @RequirePermissions(PERMISSIONS.REGISTER_SUBMIT)
  async submitRegister(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = classRegisterSchema.parse(body);
    return this.academicService.submitClassRegister(
      req.authUser!,
      parsed,
      req.correlationId ?? 'register-submit'
    );
  }

  @Get('homework')
  @RequirePermissions(PERMISSIONS.HOMEWORK_VIEW)
  async listHomework(
    @Req() req: RequestWithContext,
    @Query('section_id') sectionId?: string,
    @Query('student_id') studentId?: string
  ) {
    return this.academicService.listHomework(req.authUser!, sectionId, studentId);
  }

  @Post('homework')
  @RequirePermissions(PERMISSIONS.HOMEWORK_MANAGE)
  async createHomework(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createHomeworkSchema.parse(body);
    return this.academicService.createHomework(
      req.authUser!,
      parsed,
      req.correlationId ?? 'homework-create'
    );
  }

  @Patch('homework/:id')
  @RequirePermissions(PERMISSIONS.HOMEWORK_MANAGE)
  async updateHomework(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateHomeworkSchema.parse(body);
    return this.academicService.updateHomework(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'homework-update'
    );
  }

  @Post('homework/:id/publish')
  @RequirePermissions(PERMISSIONS.HOMEWORK_MANAGE)
  async publishHomework(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.academicService.publishHomework(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'homework-publish'
    );
  }

  @Get('assignments')
  @RequirePermissions(PERMISSIONS.ASSIGNMENT_VIEW)
  async listAssignments(@Req() req: RequestWithContext, @Query('student_id') studentId?: string) {
    return this.academicService.listAssignments(req.authUser!, studentId);
  }

  @Post('assignments')
  @RequirePermissions(PERMISSIONS.ASSIGNMENT_TEACHER_MANAGE)
  async createAssignment(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createAssignmentSchema.parse(body);
    return this.academicService.createAssignment(
      req.authUser!,
      parsed,
      req.correlationId ?? 'assignment-create'
    );
  }

  @Patch('assignments/:id')
  @RequirePermissions(PERMISSIONS.ASSIGNMENT_TEACHER_MANAGE)
  async updateAssignment(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateAssignmentSchema.parse(body);
    return this.academicService.updateAssignment(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'assignment-update'
    );
  }

  @Post('assignments/:id/submissions')
  @RequirePermissions(PERMISSIONS.ASSIGNMENT_VIEW)
  async submitAssignment(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = submitAssignmentExtendedSchema.parse(body);
    return this.academicService.submitAssignmentWork(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'assignment-submit'
    );
  }

  @Get('assignments/:id/submissions')
  @RequirePermissions(PERMISSIONS.ASSIGNMENT_VIEW)
  async listSubmissions(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.academicService.listAssignmentSubmissions(req.authUser!, uuidSchema.parse(id));
  }

  @Post('assignments/submissions/:submissionId/grade')
  @RequirePermissions(PERMISSIONS.ASSIGNMENT_TEACHER_MANAGE)
  async gradeSubmission(
    @Param('submissionId') submissionId: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = gradeSubmissionSchema.parse(body);
    return this.academicService.gradeSubmission(
      req.authUser!,
      uuidSchema.parse(submissionId),
      parsed,
      req.correlationId ?? 'assignment-grade'
    );
  }

  @Get('study-materials')
  @RequirePermissions(PERMISSIONS.STUDY_MATERIAL_VIEW)
  async listMaterials(@Req() req: RequestWithContext, @Query('student_id') studentId?: string) {
    return this.academicService.listStudyMaterials(req.authUser!, studentId);
  }

  @Post('study-materials')
  @RequirePermissions(PERMISSIONS.STUDY_MATERIAL_MANAGE)
  async createMaterial(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = studyMaterialSchema.parse(body);
    return this.academicService.createStudyMaterial(
      req.authUser!,
      parsed,
      req.correlationId ?? 'study-material'
    );
  }

  @Patch('study-materials/:id')
  @RequirePermissions(PERMISSIONS.STUDY_MATERIAL_MANAGE)
  async updateMaterial(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateStudyMaterialSchema.parse(body);
    return this.academicService.updateStudyMaterial(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'study-material-update'
    );
  }
}
