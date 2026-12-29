import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  EXAM_SCHEDULE_STATES,
  PERMISSIONS,
  createExamScheduleSchema,
  enterResultMarksSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { ExaminationsService } from './examinations.service';

const createExamSchema = z.object({
  session_id: uuidSchema.optional(),
  name: z.string().trim().min(2).max(120),
  exam_type: z.string().trim().min(2).max(40).default('TERM')
});

const correctResultSchema = z.object({
  reason: z.string().trim().min(3).max(400),
  items: z
    .array(
      z.object({
        subject_id: uuidSchema,
        marks: z.number().min(0).max(1000),
        max_marks: z.number().min(1).max(1000).default(100),
        remarks: z.string().trim().max(240).optional()
      })
    )
    .min(1)
});

const updateExamSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  exam_type: z.string().trim().min(2).max(40).optional(),
  state: z.enum(EXAM_SCHEDULE_STATES).optional()
});

@Controller()
export class ExaminationsController {
  constructor(@Inject(ExaminationsService) private readonly examsService: ExaminationsService) {}

  @Get('examinations')
  @RequirePermissions(PERMISSIONS.EXAM_VIEW)
  async listExams(@Req() req: RequestWithContext, @Query('session_id') sessionId?: string) {
    return this.examsService.listExaminations(req.authUser!, sessionId);
  }

  @Post('examinations')
  @RequirePermissions(PERMISSIONS.EXAM_SCHEDULE_MANAGE)
  async createExam(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createExamSchema.parse(body);
    return this.examsService.createExamination(
      req.authUser!,
      parsed,
      req.correlationId ?? 'exam-create'
    );
  }

  @Patch('examinations/:id')
  @RequirePermissions(PERMISSIONS.EXAM_SCHEDULE_MANAGE)
  async updateExam(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateExamSchema.parse(body);
    return this.examsService.updateExamination(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'exam-update'
    );
  }

  @Post('examinations/schedules')
  @RequirePermissions(PERMISSIONS.EXAM_SCHEDULE_MANAGE)
  async addSchedule(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createExamScheduleSchema.parse(body);
    return this.examsService.addSchedule(
      req.authUser!,
      parsed,
      req.correlationId ?? 'exam-sched-add'
    );
  }

  @Post('examinations/:id/publish')
  @RequirePermissions(PERMISSIONS.EXAM_SCHEDULE_PUBLISH)
  async publishExam(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.examsService.publishExaminationSchedule(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'exam-publish'
    );
  }

  @Get('results')
  @RequirePermissions(PERMISSIONS.RESULTS_VIEW)
  async listResults(
    @Req() req: RequestWithContext,
    @Query('examination_id') examinationId?: string,
    @Query('student_id') studentId?: string
  ) {
    return this.examsService.listResults(req.authUser!, {
      examination_id: examinationId,
      student_id: studentId
    });
  }

  @Post('results/marks')
  @RequirePermissions(PERMISSIONS.RESULTS_ENTER_MARKS)
  async enterMarks(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = enterResultMarksSchema.parse(body);
    return this.examsService.enterMarks(req.authUser!, parsed, req.correlationId ?? 'result-marks');
  }

  @Post('results/:id/verify')
  @RequirePermissions(PERMISSIONS.RESULTS_VERIFY)
  async verifyResult(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.examsService.verifyResult(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'result-verify'
    );
  }

  @Post('results/:id/publish')
  @RequirePermissions(PERMISSIONS.RESULTS_PUBLISH)
  async publishResult(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.examsService.publishResult(
      req.authUser!,
      uuidSchema.parse(id),
      req.correlationId ?? 'result-publish'
    );
  }

  @Post('results/:id/correct')
  @RequirePermissions(PERMISSIONS.RESULTS_CORRECT)
  async correctResult(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = correctResultSchema.parse(body);
    return this.examsService.correctPublishedResult(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'result-correct'
    );
  }
}
