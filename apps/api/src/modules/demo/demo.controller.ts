import { Body, Controller, HttpStatus, Inject, Post, Req } from '@nestjs/common';
import { z } from 'zod';
import { ERROR_CODES, PERMISSIONS } from '@smart-school/contracts';
import { DomainException, RequestWithContext } from '../../common/http-envelope';
import { RequirePermissions } from '../auth/auth.guard';
import { SeedService } from './seed.service';

const resetSchema = z.object({
  confirm: z.literal('RESET_DEMO_DATA')
});

@Controller('admin/demo')
export class DemoController {
  constructor(@Inject(SeedService) private readonly seedService: SeedService) {}

  @Post('reset')
  @RequirePermissions(PERMISSIONS.DEMO_RESET)
  async resetDemo(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Reset confirmation token confirm="RESET_DEMO_DATA" is required.',
        HttpStatus.BAD_REQUEST,
        'confirm'
      );
    }
    const auth = req.authUser!;
    const result = await this.seedService.resetDemoData(
      auth.userId,
      auth.role,
      req.correlationId ?? 'demo-reset',
      {
        director: process.env.DEMO_DIRECTOR_PASSWORD,
        administrator: process.env.DEMO_ADMIN_PASSWORD,
        teacher: process.env.DEMO_TEACHER_PASSWORD,
        parent: process.env.DEMO_PARENT_PASSWORD,
        student: process.env.DEMO_STUDENT_PASSWORD
      }
    );
    return {
      reset_completed: true,
      school_id: result.school_id,
      session_id: result.session_id,
      demo_notice: 'Fictional exhibition data restored cleanly without modifying schema or permissions.'
    };
  }
}
