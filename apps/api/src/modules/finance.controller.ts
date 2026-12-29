import { Body, Controller, Get, Headers, Inject, Param, Post, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import {
  PERMISSIONS,
  collectFeePaymentSchema,
  createFeeItemSchema,
  createPaymentIntentSchema,
  isoDateSchema,
  uuidSchema
} from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { Public, RequirePermissions } from './auth/auth.guard';
import { FinanceService } from './finance.service';

const createStructureSchema = z.object({
  session_id: uuidSchema.optional(),
  class_id: uuidSchema.optional(),
  category: z.string().trim().min(2).max(80),
  amount: z.number().positive().max(1000000),
  frequency: z.string().trim().min(2).max(30).default('QUARTERLY')
});

const webhookSchema = z.object({
  provider_reference: z.string().trim().min(3),
  outcome: z.enum(['SUCCESSFUL', 'FAILED', 'CANCELLED']),
  failure_reason: z.string().trim().max(240).optional()
});

const concessionRefundSchema = z.object({
  fee_item_id: uuidSchema,
  payment_id: uuidSchema.optional(),
  request_type: z.enum(['CONCESSION', 'REFUND']),
  amount: z.number().positive().max(1000000),
  reason: z.string().trim().min(3).max(400)
});

const createExpenseSchema = z.object({
  category: z.string().trim().min(2).max(80),
  amount: z.number().positive().max(10000000),
  expense_date: isoDateSchema,
  description: z.string().trim().min(3).max(400)
});

@Controller()
export class FinanceController {
  constructor(@Inject(FinanceService) private readonly financeService: FinanceService) {}

  @Get('fees')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  async getFees(@Req() req: RequestWithContext, @Query('student_id') studentId?: string) {
    return this.financeService.getFeeOverview(req.authUser!, studentId);
  }

  @Post('fees/structures')
  @RequirePermissions(PERMISSIONS.FEES_MANAGE)
  async createStructure(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createStructureSchema.parse(body);
    return this.financeService.createFeeStructure(
      req.authUser!,
      parsed,
      req.correlationId ?? 'fee-structure'
    );
  }

  @Post('fees/items')
  @RequirePermissions(PERMISSIONS.FEES_MANAGE)
  async createFeeItem(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createFeeItemSchema.parse(body);
    return this.financeService.createFeeItem(
      req.authUser!,
      parsed,
      req.correlationId ?? 'fee-item'
    );
  }

  @Post('fees/collect')
  @RequirePermissions(PERMISSIONS.PAYMENTS_COLLECT)
  async collectPayment(
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: RequestWithContext
  ) {
    const parsed = collectFeePaymentSchema.parse(body);
    return this.financeService.collectFeePayment(
      req.authUser!,
      parsed,
      idempotencyKey,
      req.correlationId ?? 'fee-collect'
    );
  }

  @Post('payments/intents')
  @RequirePermissions(PERMISSIONS.PAYMENTS_INITIATE_PARENT)
  async createPaymentIntent(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createPaymentIntentSchema.parse(body);
    return this.financeService.createPaymentIntent(
      req.authUser!,
      parsed,
      req.correlationId ?? 'payment-intent'
    );
  }

  @Public()
  @Post('payments/webhooks/:provider')
  async paymentWebhook(
    @Param('provider') provider: string,
    @Headers('x-sandbox-signature') signature: string | undefined,
    @Body() body: unknown,
    @Req() req: RequestWithContext
  ) {
    const parsed = webhookSchema.parse(body);
    return this.financeService.handleProviderWebhook(
      provider,
      signature,
      parsed,
      req.correlationId ?? 'payment-webhook'
    );
  }

  @Get('fees/concessions-refunds')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  async listConcessionsAndRefunds(@Req() req: RequestWithContext) {
    return this.financeService.listConcessionsAndRefunds(req.authUser!.schoolId);
  }

  @Post('fees/concessions-refunds')
  @RequirePermissions(PERMISSIONS.CONCESSION_REFUND_REQUEST)
  async requestConcessionOrRefund(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = concessionRefundSchema.parse(body);
    return this.financeService.requestConcessionOrRefund(
      req.authUser!,
      parsed,
      req.correlationId ?? 'concession-refund'
    );
  }

  @Get('expenses')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  async listExpenses(@Req() req: RequestWithContext) {
    return this.financeService.listExpenses(req.authUser!.schoolId);
  }

  @Post('expenses')
  @RequirePermissions(PERMISSIONS.EXPENSES_MANAGE)
  async createExpense(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = createExpenseSchema.parse(body);
    return this.financeService.createExpense(
      req.authUser!,
      parsed,
      req.correlationId ?? 'expense-create'
    );
  }
}
