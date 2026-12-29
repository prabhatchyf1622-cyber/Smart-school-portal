import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import { Pool } from 'pg';
import { AppConfig, loadConfig } from '../config/env';

export const DATABASE_CONFIG_TOKEN = 'DATABASE_CONFIG_TOKEN';

export interface QueryResultRow {
  [column: string]: unknown;
}

export interface SqlExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
}

@Injectable()
export class DatabaseService implements SqlExecutor, OnModuleDestroy {
  private pgPool: Pool | null = null;
  private pglite: PGlite | null = null;
  private readonly config: AppConfig;
  private initPromise: Promise<void> | null = null;

  constructor(@Optional() @Inject(DATABASE_CONFIG_TOKEN) customConfig?: Partial<AppConfig>) {
    const base = loadConfig();
    this.config = { ...base, ...customConfig };
  }

  private async ensureInitialized(): Promise<void> {
    if (this.pgPool || this.pglite) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      if (this.config.databaseDriver === 'postgres') {
        if (!this.config.databaseUrl) {
          throw new Error('DATABASE_URL is required when DATABASE_DRIVER=postgres');
        }
        this.pgPool = new Pool({
          connectionString: this.config.databaseUrl,
          max: 10
        });
      } else {
        const dir = this.config.pgliteDataDir;
        if (dir !== ':memory:' && !dir.startsWith('memory://')) {
          fs.mkdirSync(path.resolve(dir), { recursive: true });
          this.pglite = new PGlite(path.resolve(dir));
        } else {
          this.pglite = new PGlite();
        }
        await this.pglite.waitReady;
      }
    })();

    return this.initPromise;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: unknown[] = []
  ): Promise<{ rows: T[]; rowCount: number }> {
    await this.ensureInitialized();
    if (this.pgPool) {
      const res = await this.pgPool.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
    }
    if (!this.pglite) {
      throw new Error('Database engine not initialized');
    }
    const res = await this.pglite.query<T>(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }

  async exec(sql: string): Promise<void> {
    await this.ensureInitialized();
    if (this.pgPool) {
      await this.pgPool.query(sql);
      return;
    }
    if (!this.pglite) {
      throw new Error('Database engine not initialized');
    }
    await this.pglite.exec(sql);
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    await this.ensureInitialized();
    if (this.pgPool) {
      const client = await this.pgPool.connect();
      try {
        await client.query('BEGIN');
        const executor: SqlExecutor = {
          query: async <R extends QueryResultRow = QueryResultRow>(
            sql: string,
            params: unknown[] = []
          ) => {
            const res = await client.query<R>(sql, params);
            return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
          },
          exec: async (sql: string) => {
            await client.query(sql);
          }
        };
        const result = await fn(executor);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    if (!this.pglite) {
      throw new Error('Database engine not initialized');
    }

    return this.pglite.transaction(async (pgTx) => {
      const executor: SqlExecutor = {
        query: async <R extends QueryResultRow = QueryResultRow>(
          sql: string,
          params: unknown[] = []
        ) => {
          const res = await pgTx.query<R>(sql, params);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
        exec: async (sql: string) => {
          await pgTx.exec(sql);
        }
      };
      return fn(executor);
    });
  }

  async healthCheck(): Promise<{ ok: boolean; driver: string }> {
    await this.query('SELECT 1 AS ok');
    return { ok: true, driver: this.config.databaseDriver };
  }

  async close(): Promise<void> {
    if (this.pgPool) {
      await this.pgPool.end();
      this.pgPool = null;
    }
    if (this.pglite) {
      await this.pglite.close();
      this.pglite = null;
    }
    this.initPromise = null;
  }

  async onModuleDestroy(): Promise<void> {
    await this.close();
  }
}
