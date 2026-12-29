import 'reflect-metadata';
import { json, urlencoded } from 'express';
import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { appLogger } from './common/logger';
import { loadConfig } from './config/env';
import { DatabaseService } from './database/database.service';
import { runMigrationsUp } from './database/migration-runner';
import { SeedService } from './modules/demo/seed.service';

async function bootstrap() {
  const config = loadConfig();
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });

  app.setGlobalPrefix('v1');
  app.use(helmet());
  // Bound JSON/form request payloads to mitigate memory exhaustion (zod v3 advisory & DoS defense)
  app.use(json({ limit: '8mb' }));
  app.use(urlencoded({ extended: true, limit: '256kb' }));
  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });
  app.useWebSocketAdapter(new WsAdapter(app));

  const db = app.get(DatabaseService);
  await runMigrationsUp(db);

  if (config.seedOnBoot) {
    const seeder = app.get(SeedService);
    await seeder.seedIfEmpty();
  }

  await app.listen(config.port);
  appLogger.log({
    level: 'info',
    module: 'bootstrap',
    message: `Smart School API listening on port ${config.port}`,
    details: {
      driver: config.databaseDriver,
      profile: config.appProfile
    }
  });
}

bootstrap().catch((err) => {
  console.error('Fatal API bootstrap error:', err);
  process.exit(1);
});
