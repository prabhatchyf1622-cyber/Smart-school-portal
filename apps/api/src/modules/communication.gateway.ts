import { IncomingMessage } from 'node:http';
import { Inject, Injectable } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer
} from '@nestjs/websockets';
import jwt from 'jsonwebtoken';
import { Server, WebSocket } from 'ws';
import { RoleCode, WS_EVENT_NAMES, WsEnvelope } from '@smart-school/contracts';
import { appLogger } from '../common/logger';
import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';

interface WsClaims {
  sub: string;
  school_id: string;
  sid: string;
  role: RoleCode;
  type: 'access';
}

export interface AuthedSocket extends WebSocket {
  userId?: string;
  schoolId?: string;
  role?: RoleCode;
}

@Injectable()
@WebSocketGateway({ path: '/ws' })
export class CommunicationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly config = loadConfig();
  private readonly socketsByUser = new Map<string, Set<AuthedSocket>>();

  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async handleConnection(client: AuthedSocket, req: IncomingMessage): Promise<void> {
    try {
      const reqUrl = new URL(req.url ?? '/ws', 'http://localhost');
      const queryToken = reqUrl.searchParams.get('token') ?? '';
      const authHeader = req.headers.authorization ?? '';
      const headerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const token = queryToken || headerToken;

      if (!token) {
        client.close(4401, 'Authentication required');
        return;
      }

      const claims = jwt.verify(token, this.config.jwtAccessSecret) as WsClaims;
      if (claims.type !== 'access') {
        client.close(4401, 'Invalid token type');
        return;
      }

      const res = await this.db.query<{ status: string; revoked_at: string | null; expires_at: string }>(
        `SELECT u.status, s.revoked_at, s.expires_at
         FROM users u
         JOIN sessions s ON s.id = $2 AND s.user_id = u.id
         WHERE u.id = $1 AND u.school_id = $3
         LIMIT 1`,
        [claims.sub, claims.sid, claims.school_id]
      );
      const row = res.rows[0];
      if (
        !row ||
        row.status !== 'ACTIVE' ||
        row.revoked_at ||
        new Date(row.expires_at).getTime() <= Date.now()
      ) {
        client.close(4401, 'Session invalid or inactive');
        return;
      }

      client.userId = claims.sub;
      client.schoolId = claims.school_id;
      client.role = claims.role;

      let userSockets = this.socketsByUser.get(claims.sub);
      if (!userSockets) {
        userSockets = new Set();
        this.socketsByUser.set(claims.sub, userSockets);
      }
      userSockets.add(client);

      this.sendToSocket(client, WS_EVENT_NAMES.CONNECTION_READY, {
        user_id: claims.sub,
        school_id: claims.school_id,
        role: claims.role
      });
    } catch {
      client.close(4401, 'Authentication failed');
    }
  }

  handleDisconnect(client: AuthedSocket): void {
    if (!client.userId) return;
    const set = this.socketsByUser.get(client.userId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) {
      this.socketsByUser.delete(client.userId);
    }
  }

  @SubscribeMessage('ping')
  handlePing(client: AuthedSocket) {
    return {
      event: 'pong',
      payload: { ts: new Date().toISOString(), user_id: client.userId ?? null }
    };
  }

  private sendToSocket(socket: AuthedSocket, event: string, payload: unknown, correlationId?: string) {
    if (socket.readyState !== WebSocket.OPEN) return;
    const envelope: WsEnvelope = {
      event,
      payload,
      timestamp: new Date().toISOString(),
      correlation_id: correlationId
    };
    socket.send(JSON.stringify(envelope));
  }

  emitToUsers(userIds: string[], event: string, payload: unknown, correlationId?: string): void {
    for (const uid of new Set(userIds)) {
      const set = this.socketsByUser.get(uid);
      if (!set) continue;
      for (const sock of set) {
        try {
          this.sendToSocket(sock, event, payload, correlationId);
        } catch (err) {
          appLogger.log({
            level: 'warn',
            module: 'ws',
            message: err instanceof Error ? err.message : 'WS emit failed',
            actor_id: uid
          });
        }
      }
    }
  }
}
