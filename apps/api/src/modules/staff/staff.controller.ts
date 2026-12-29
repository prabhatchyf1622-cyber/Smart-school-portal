import { Body, Controller, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  ATTENDANCE_STATUSES,
  PERMISSIONS,
  RECORD_STATUSES,
  createStaffSchema,
  isoDateSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { StaffService } from './staff.service';

const updateStaffSchema = z.object({
  display_name: z.string().trim().min(2).max(120).optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  department: z.string().trim().max(80).optional(),
  qualification: z.string().trim().max(120).optional()
});

const statusSchema = z.object({ status: z.enum(RECORD_STATUSES) });

const staffAttendanceSchema = z.object({
  staff_id: uuidSchema,
  date: isoDateSchema,
  status: z.enum(ATTENDANCE_STATUSES),
  remarks: z.string().trim().max(240).optional()
});

const leaveRequestSchema = z.object({
  staff_id: uuidSchema.optional(),
  starts_on: isoDateSchema,
  ends_on: isoDateSchema,
  leave_type: z.string().trim().min(2).max(40),
  reason: z.string().trim().min(3).max(400)
});

const dutySchema = z.object({
  staff_id: uuidSchema,
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional(),
  duty_date: isoDateSchema.optional()
});

@Controller('staff')
export class StaffController {
  constructor(@Inject(StaffService) private readonly staffService: StaffService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.STAFF_VIEW)
  async list(
    @Req() req: RequestWithContext,
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('q') q?: string
  ) {
    return this.staffService.listStaff(req.authUser!, { category, status, q });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.STAFF_MANAGE)
  async create(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createStaffSchema.parse(body);
    return this.staffService.createStaff(req.authUser!, parsed, req.correlationId ?? 'staff-create');
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.STAFF_MANAGE)
  async update(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = updateStaffSchema.parse(body);
    return this.staffService.updateStaff(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'staff-update'
    );
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.STAFF_MANAGE)
  async updateStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = statusSchema.parse(body);
    return this.staffService.updateStaffStatus(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.status,
      req.correlationId ?? 'staff-status'
    );
  }

  @Get('attendance')
  @RequirePermissions(PERMISSIONS.STAFF_ATTENDANCE_MANAGE)
  async listAttendance(@Req() req: RequestWithContext, @Query('date') date?: string) {
    return this.staffService.listStaffAttendance(req.authUser!.schoolId, date);
  }

  @Post('attendance')
  @RequirePermissions(PERMISSIONS.STAFF_ATTENDANCE_MANAGE)
  async recordAttendance(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = staffAttendanceSchema.parse(body);
    return this.staffService.recordStaffAttendance(
      req.authUser!,
      parsed,
      req.correlationId ?? 'staff-att'
    );
  }

  @Get('leave-requests')
  @RequirePermissions(PERMISSIONS.STAFF_LEAVE_REQUEST)
  async listLeaves(@Req() req: RequestWithContext) {
    return this.staffService.listLeaveRequests(req.authUser!);
  }

  @Post('leave-requests')
  @RequirePermissions(PERMISSIONS.STAFF_LEAVE_REQUEST)
  async submitLeave(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = leaveRequestSchema.parse(body);
    return this.staffService.submitLeaveRequest(
      req.authUser!,
      parsed,
      req.correlationId ?? 'staff-leave'
    );
  }

  @Get('duties')
  @RequirePermissions(PERMISSIONS.STAFF_VIEW)
  async listDuties(@Req() req: RequestWithContext) {
    return this.staffService.listDuties(req.authUser!.schoolId);
  }

  @Post('duties')
  @RequirePermissions(PERMISSIONS.STAFF_MANAGE)
  async createDuty(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = dutySchema.parse(body);
    return this.staffService.createDuty(req.authUser!, parsed, req.correlationId ?? 'staff-duty');
  }
}
