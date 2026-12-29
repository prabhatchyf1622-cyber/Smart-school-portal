import { Controller, Get, Inject } from '@nestjs/common';
import { loadConfig } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import { Public } from '../auth/auth.guard';

@Controller('health')
export class HealthController {
  private readonly config = loadConfig();

  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  @Public()
  @Get('live')
  live() {
    return {
      status: 'ok',
      service: 'smart-school-api',
      profile: this.config.appProfile,
      exhibition_mode: this.config.exhibitionMode,
      adapters: {
        payment: this.config.paymentProviderMode,
        sms: this.config.smsProviderMode,
        email: this.config.emailProviderMode,
        video: this.config.videoProviderMode
      }
    };
  }

  @Public()
  @Get('ready')
  async ready() {
    const dbStatus = await this.db.healthCheck();
    return {
      status: dbStatus.ok ? 'ready' : 'degraded',
      database: dbStatus,
      cache: { ok: true, mode: this.config.redisUrl ? 'redis' : 'in_memory_fallback' },
      storage: { ok: true, mode: 'local_private_storage' }
    };
  }
}
