import { Body, Controller, Get, Inject, Param, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  ADMISSION_STATES,
  PERMISSIONS,
  createAdmissionSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { AdmissionsService } from './admissions.service';

const createWithSubmitSchema = createAdmissionSchema.extend({
  submit_now: z.boolean().default(false)
});

const transitionSchema = z.object({
  state: z.enum(ADMISSION_STATES),
  remarks: z.string().trim().max(400).optional()
});

const convertSchema = z.object({
  student_number: z.string().trim().min(2).max(40),
  section_id: uuidSchema.optional(),
  roll_number: z.string().trim().max(20).optional()
});

@Controller('admissions')
export class AdmissionsController {
  constructor(@Inject(AdmissionsService) private readonly admissionsService: AdmissionsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ADMISSIONS_VIEW)
  async list(
    @Req() req: RequestWithContext,
    @Query('state') state?: string,
    @Query('session_id') session_id?: string,
    @Query('q') q?: string
  ) {
    return this.admissionsService.listApplications(req.authUser!.schoolId, {
      state,
      session_id,
      q
    });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ADMISSIONS_MANAGE)
  async create(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createWithSubmitSchema.parse(body);
    return this.admissionsService.createApplication(
      req.authUser!,
      parsed,
      req.correlationId ?? 'admission-create'
    );
  }

  @Post(':id/transition')
  @RequirePermissions(PERMISSIONS.ADMISSIONS_MANAGE)
  async transition(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = transitionSchema.parse(body);
    return this.admissionsService.transitionApplication(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.state,
      parsed.remarks,
      req.correlationId ?? 'admission-transition'
    );
  }

  @Post(':id/convert')
  @RequirePermissions(PERMISSIONS.ADMISSIONS_CONVERT)
  async convert(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = convertSchema.parse(body);
    return this.admissionsService.convertToStudent(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'admission-convert'
    );
  }
}
