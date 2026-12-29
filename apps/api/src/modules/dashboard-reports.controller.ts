import { Body, Controller, Get, Inject, Post, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { DashboardReportsService } from './dashboard-reports.service';

const verifyBackupSchema = z.object({
  backup_reference: z.string().trim().min(3).max(200)
});

const restoreRequestSchema = z.object({
  backup_reference: z.string().trim().min(3).max(200),
  reason: z.string().trim().min(5).max(400)
});

@Controller()
export class DashboardReportsController {
  constructor(
    @Inject(DashboardReportsService) private readonly service: DashboardReportsService
  ) {}

  @Get('dashboard')
  @RequirePermissions(PERMISSIONS.SCHOOL_SUMMARY_VIEW)
  async getDashboard(@Req() req: RequestWithContext) {
    return this.service.getProducerDashboard(req.authUser!);
  }

  @Get('reports/consolidated')
  @RequirePermissions(PERMISSIONS.REPORTS_VIEW)
  async getConsolidated(@Req() req: RequestWithContext, @Query('session_id') sessionId?: string) {
    return this.service.getConsolidatedReport(req.authUser!, sessionId);
  }

  @Get('reports/export')
  @RequirePermissions(PERMISSIONS.REPORTS_EXPORT)
  async exportReport(
    @Req() req: RequestWithContext,
    @Query('type') type: 'STUDENTS' | 'FEES' | 'EXCEPTIONS' = 'STUDENTS',
    @Query('format') format: 'json' | 'csv' = 'json',
    @Res({ passthrough: true }) res: Response
  ) {
    const safeType = type === 'FEES' || type === 'EXCEPTIONS' ? type : 'STUDENTS';
    const data = await this.service.exportCsvReport(req.authUser!, safeType);
    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="smart-school-${safeType.toLowerCase()}.csv"`);
    }
    return data;
  }

  @Get('search')
  @RequirePermissions(PERMISSIONS.SCHOOL_SUMMARY_VIEW)
  async search(@Req() req: RequestWithContext, @Query('q') q = '') {
    return this.service.globalSearch(req.authUser!, q);
  }

  @Get('backups')
  @RequirePermissions(PERMISSIONS.BACKUP_OVERSIGHT)
  async listBackups(@Req() req: RequestWithContext) {
    return this.service.listBackups(req.authUser!.schoolId);
  }

  @Post('backups/create')
  @RequirePermissions(PERMISSIONS.BACKUP_OVERSIGHT)
  async createBackup(@Req() req: RequestWithContext) {
    return this.service.createLogicalSnapshotBackup(
      req.authUser!,
      req.correlationId ?? 'backup-create'
    );
  }

  @Post('backups/verify')
  @RequirePermissions(PERMISSIONS.BACKUP_OVERSIGHT)
  async verifyBackup(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = verifyBackupSchema.parse(body);
    return this.service.verifyBackupChecksum(
      req.authUser!,
      parsed.backup_reference,
      req.correlationId ?? 'backup-verify'
    );
  }

  @Post('backups/restore-request')
  @RequirePermissions(PERMISSIONS.BACKUP_OVERSIGHT)
  async requestBackupRestore(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = restoreRequestSchema.parse(body);
    return this.service.requestBackupRestore(
      req.authUser!,
      parsed.backup_reference,
      parsed.reason,
      req.correlationId ?? 'backup-restore-request'
    );
  }

  @Get('consumer/children')
  @RequirePermissions(PERMISSIONS.CONSUMER_CHILDREN_VIEW)
  async getConsumerChildren(@Req() req: RequestWithContext) {
    return this.service.getConsumerChildren(req.authUser!);
  }

  @Get('consumer/home')
  @RequirePermissions(PERMISSIONS.CONSUMER_HOME_VIEW)
  async getConsumerHome(@Req() req: RequestWithContext, @Query('student_id') studentId?: string) {
    return this.service.getConsumerHome(req.authUser!, studentId);
  }
}
