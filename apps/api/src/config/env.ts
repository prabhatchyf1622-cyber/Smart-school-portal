import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type DatabaseDriver = 'pglite' | 'postgres';

export interface AppConfig {
  nodeEnv: string;
  appProfile: string;
  port: number;
  corsOrigins: string[];
  databaseDriver: DatabaseDriver;
  databaseUrl: string;
  pgliteDataDir: string;
  redisUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  fileSigningSecret: string;
  paymentWebhookSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  fileStorageDir: string;
  maxUploadBytes: number;
  exhibitionMode: boolean;
  allowDemoReset: boolean;
  seedOnBoot: boolean;
  paymentProviderMode: string;
  smsProviderMode: string;
  emailProviderMode: string;
  videoProviderMode: string;
}

const EPHEMERAL_DEV_SEEDS = new Map<string, string>();

function getSecretOrEphemeral(key: string, nodeEnv: string): string {
  const val = process.env[key];
  if (val && val.trim().length >= 32 && !val.startsWith('CHANGE_ME')) {
    return val.trim();
  }
  if (nodeEnv === 'production') {
    throw new Error(`Missing or insecure required production secret: ${key}`);
  }
  const existing = EPHEMERAL_DEV_SEEDS.get(key);
  if (existing) {
    return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  EPHEMERAL_DEV_SEEDS.set(key, generated);
  return generated;
}

export function loadEnvFileIfPresent(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env')
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (process.env[k] === undefined) {
        process.env[k] = v;
      }
    }
    break;
  }
}

export function loadConfig(): AppConfig {
  loadEnvFileIfPresent();
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const driverRaw = (process.env.DATABASE_DRIVER ?? 'pglite').toLowerCase();
  const databaseDriver: DatabaseDriver = driverRaw === 'postgres' ? 'postgres' : 'pglite';

  return {
    nodeEnv,
    appProfile: process.env.APP_PROFILE ?? 'exhibition_demo',
    port: Number(process.env.PORT ?? 4000),
    corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://localhost:8081')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    databaseDriver,
    databaseUrl: process.env.DATABASE_URL ?? '',
    pgliteDataDir: process.env.PGLITE_DATA_DIR ?? './data/pglite',
    redisUrl: process.env.REDIS_URL ?? '',
    jwtAccessSecret: getSecretOrEphemeral('JWT_ACCESS_SECRET', nodeEnv),
    jwtRefreshSecret: getSecretOrEphemeral('JWT_REFRESH_SECRET', nodeEnv),
    fileSigningSecret: getSecretOrEphemeral('FILE_SIGNING_SECRET', nodeEnv),
    paymentWebhookSecret: getSecretOrEphemeral('PAYMENT_WEBHOOK_SECRET', nodeEnv),
    accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900),
    refreshTokenTtlSeconds: Number(process.env.REFRESH_TOKEN_TTL_SECONDS ?? 604800),
    fileStorageDir: process.env.FILE_STORAGE_DIR ?? './uploads',
    maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 5242880),
    exhibitionMode: (process.env.EXHIBITION_MODE ?? 'true') === 'true',
    allowDemoReset: (process.env.ALLOW_DEMO_RESET ?? 'true') === 'true',
    seedOnBoot: (process.env.SEED_ON_BOOT ?? 'true') === 'true',
    paymentProviderMode: process.env.PAYMENT_PROVIDER_MODE ?? 'sandbox',
    smsProviderMode: process.env.SMS_PROVIDER_MODE ?? 'sandbox',
    emailProviderMode: process.env.EMAIL_PROVIDER_MODE ?? 'sandbox',
    videoProviderMode: process.env.VIDEO_PROVIDER_MODE ?? 'sandbox_webrtc'
  };
}
