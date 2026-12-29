import { Body, Controller, Get, Inject, Post, Req } from '@nestjs/common';
import { z } from 'zod';
import { loginRequestSchema, refreshRequestSchema } from '@smart-school/contracts';
import { RequestWithContext } from '../../common/http-envelope';
import { Public } from './auth.guard';
import { AuthService } from './auth.service';

const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8).max(128)
});

@Controller()
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post('auth/login')
  async login(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = loginRequestSchema.parse(body);
    return this.authService.login({
      identifier: parsed.identifier,
      password: parsed.password,
      schoolCode: parsed.school_code,
      deviceId: parsed.device_id,
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
      correlationId: req.correlationId ?? 'login'
    });
  }

  @Public()
  @Post('auth/refresh')
  async refresh(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = refreshRequestSchema.parse(body);
    return this.authService.refresh(parsed.refresh_token, req.correlationId ?? 'refresh');
  }

  @Post('auth/logout')
  async logout(@Req() req: RequestWithContext) {
    return this.authService.logout(req.authUser!, req.correlationId ?? 'logout');
  }

  @Post('auth/revoke-all')
  async revokeAll(@Req() req: RequestWithContext) {
    return this.authService.revokeAllSessions(req.authUser!, req.correlationId ?? 'revoke-all');
  }

  @Post('auth/change-password')
  async changePassword(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = changePasswordSchema.parse(body);
    return this.authService.changePassword(
      req.authUser!,
      parsed.current_password,
      parsed.new_password,
      req.correlationId ?? 'change-password'
    );
  }

  @Get('me')
  async me(@Req() req: RequestWithContext) {
    return this.authService.getMe(req.authUser!);
  }
}
