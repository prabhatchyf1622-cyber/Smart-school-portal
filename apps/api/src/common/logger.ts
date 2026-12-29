const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'refresh_token',
  'refresh_hash',
  'access_token',
  'token',
  'secret',
  'authorization',
  'cookie'
]);

export function sanitizeLogPayload(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeLogPayload(item));
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeLogPayload(v);
      }
    }
    return out;
  }
  return input;
}

export interface LogEntry {
  level: 'info' | 'warn' | 'error';
  message: string;
  module: string;
  request_id?: string;
  correlation_id?: string;
  actor_id?: string;
  school_id?: string;
  details?: Record<string, unknown>;
}

export class StructuredLogger {
  log(entry: LogEntry): void {
    const record = {
      timestamp: new Date().toISOString(),
      level: entry.level,
      module: entry.module,
      message: entry.message,
      request_id: entry.request_id,
      correlation_id: entry.correlation_id,
      actor_id: entry.actor_id,
      school_id: entry.school_id,
      details: entry.details ? sanitizeLogPayload(entry.details) : undefined
    };
    const serialized = JSON.stringify(record);
    if (entry.level === 'error') {
      console.error(serialized);
    } else if (entry.level === 'warn') {
      console.warn(serialized);
    } else if (process.env.NODE_ENV !== 'test') {
      console.info(serialized);
    }
  }
}

export const appLogger = new StructuredLogger();
