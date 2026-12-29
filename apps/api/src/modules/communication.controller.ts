import { Body, Controller, Get, Inject, Param, Patch, Post, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  PERMISSIONS,
  createCallSchema,
  createConversationSchema,
  moderationReportSchema,
  sendMessageSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { RequirePermissions } from './auth/auth.guard';
import { CommunicationService } from './communication.service';

const receiptSchema = z.object({
  type: z.enum(['delivered', 'read'])
});

const updateMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000).optional(),
  retract: z.boolean().default(false),
  expected_version: z.number().int().positive().optional()
});

const signalSchema = z.object({
  signal_type: z.enum(['offer', 'answer', 'ice_candidate']),
  data: z.record(z.unknown())
});

const endCallSchema = z.object({
  reason: z.string().trim().min(1).max(200).default('completed')
});

const moderateSchema = z.object({
  action: z.enum(['MUTE_PARTICIPANT', 'BLOCK_PARTICIPANT', 'CLOSE_CONVERSATION', 'RESOLVE_REPORT']),
  target_user_id: uuidSchema.optional(),
  report_id: uuidSchema.optional(),
  resolution_note: z.string().trim().min(2).max(400)
});

@Controller()
export class CommunicationController {
  constructor(
    @Inject(CommunicationService) private readonly commService: CommunicationService
  ) {}

  @Get('conversations')
  @RequirePermissions(PERMISSIONS.COMM_VIEW)
  async listConversations(@Req() req: RequestWithContext) {
    return this.commService.listConversations(req.authUser!);
  }

  @Post('conversations')
  @RequirePermissions(PERMISSIONS.COMM_SEND)
  async createConversation(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createConversationSchema.parse(body);
    return this.commService.createConversation(
      req.authUser!,
      parsed,
      req.correlationId ?? 'conv-create'
    );
  }

  @Get('conversations/:id/messages')
  @RequirePermissions(PERMISSIONS.COMM_VIEW)
  async getMessages(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.commService.getMessages(req.authUser!, uuidSchema.parse(id));
  }

  @Post('conversations/:id/messages')
  @RequirePermissions(PERMISSIONS.COMM_SEND)
  async sendMessage(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = sendMessageSchema.parse(body);
    return this.commService.sendMessage(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'msg-send'
    );
  }

  @Post('conversations/:id/messages/:messageId/receipt')
  @RequirePermissions(PERMISSIONS.COMM_VIEW)
  async markReceipt(
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = receiptSchema.parse(body);
    return this.commService.markReceipt(
      req.authUser!,
      uuidSchema.parse(id),
      uuidSchema.parse(messageId),
      parsed.type,
      req.correlationId ?? 'msg-receipt'
    );
  }

  @Patch('conversations/:id/messages/:messageId')
  @RequirePermissions(PERMISSIONS.COMM_SEND)
  async updateMessage(
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = updateMessageSchema.parse(body);
    return this.commService.updateMessage(
      req.authUser!,
      uuidSchema.parse(id),
      uuidSchema.parse(messageId),
      parsed,
      req.correlationId ?? 'msg-update'
    );
  }

  @Post('conversations/:id/calls')
  @RequirePermissions(PERMISSIONS.COMM_CALL)
  async createCall(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createCallSchema.parse(body);
    return this.commService.createCallSession(
      req.authUser!,
      uuidSchema.parse(id),
      parsed.call_type,
      req.correlationId ?? 'call-create'
    );
  }

  @Post('calls/:callId/join')
  @RequirePermissions(PERMISSIONS.COMM_CALL)
  async joinCall(@Param('callId') callId: string, @Req() req: RequestWithContext) {
    return this.commService.joinCall(
      req.authUser!,
      uuidSchema.parse(callId),
      req.correlationId ?? 'call-join'
    );
  }

  @Post('calls/:callId/signal')
  @RequirePermissions(PERMISSIONS.COMM_CALL)
  async relaySignal(
    @Param('callId') callId: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = signalSchema.parse(body);
    return this.commService.relayCallSignal(
      req.authUser!,
      uuidSchema.parse(callId),
      parsed,
      req.correlationId ?? 'call-signal'
    );
  }

  @Post('calls/:callId/end')
  @RequirePermissions(PERMISSIONS.COMM_CALL)
  async endCall(
    @Param('callId') callId: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = endCallSchema.parse(body);
    return this.commService.endCall(
      req.authUser!,
      uuidSchema.parse(callId),
      parsed.reason,
      req.correlationId ?? 'call-end'
    );
  }

  @Post('conversations/:id/report')
  @RequirePermissions(PERMISSIONS.COMM_VIEW)
  async reportConversation(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = moderationReportSchema.parse(body);
    return this.commService.reportConversation(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'comm-report'
    );
  }

  @Get('moderation/reports')
  @RequirePermissions(PERMISSIONS.COMM_MODERATE)
  async listModerationReports(@Req() req: RequestWithContext) {
    return this.commService.listModerationReports(req.authUser!.schoolId);
  }

  @Post('conversations/:id/moderate')
  @RequirePermissions(PERMISSIONS.COMM_MODERATE)
  async moderate(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = moderateSchema.parse(body);
    return this.commService.moderateAction(
      req.authUser!,
      uuidSchema.parse(id),
      parsed,
      req.correlationId ?? 'comm-moderate'
    );
  }
}
