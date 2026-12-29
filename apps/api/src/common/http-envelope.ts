import crypto from 'node:crypto';
import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
  NestMiddleware
} from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { Observable, map } from 'rxjs';
import { ZodError } from 'zod';
import {
  ApiErrorItem,
  ERROR_CODES,
  buildErrorEnvelope,
  buildSuccessEnvelope
} from '@smart-school/contracts';
import { appLogger } from './logger';

export interface RequestWithContext extends Request {
  requestId?: string;
  correlationId?: string;
  authUser?: AuthenticatedContext;
}

export interface AuthenticatedContext {
  userId: string;
  schoolId: string;
  sessionId: string;
  role: 'DIRECTOR' | 'ADMINISTRATOR' | 'TEACHER' | 'PARENT' | 'STUDENT';
  displayName: string;
  email: string;
  staffId?: string | null;
  studentId?: string | null;
  guardianId?: string | null;
}

export class DomainException extends HttpException {
  constructor(
    public readonly errorCode: string,
    message: string,
    status: HttpStatus,
    public readonly field?: string
  ) {
    super({ code: errorCode, message, field }, status);
  }
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: RequestWithContext, res: Response, next: NextFunction): void {
    const incomingReqId = req.header('x-request-id');
    const incomingCorrId = req.header('x-correlation-id');
    const requestId =
      incomingReqId && incomingReqId.trim().length > 0 ? incomingReqId.trim() : crypto.randomUUID();
    const correlationId =
      incomingCorrId && incomingCorrId.trim().length > 0 ? incomingCorrId.trim() : requestId;
    req.requestId = requestId;
    req.correlationId = correlationId;
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-correlation-id', correlationId);
    next();
  }
}

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<RequestWithContext>();
    const requestId = req.requestId ?? crypto.randomUUID();
    return next.handle().pipe(
      map((payload: unknown) => {
        if (
          payload &&
          typeof payload === 'object' &&
          'data' in payload &&
          'request_id' in payload &&
          'errors' in payload
        ) {
          return payload;
        }
        if (
          payload &&
          typeof payload === 'object' &&
          '__envelopeData' in payload &&
          '__envelopeMeta' in payload
        ) {
          const wrapped = payload as {
            __envelopeData: unknown;
            __envelopeMeta: Record<string, unknown>;
          };
          return buildSuccessEnvelope(wrapped.__envelopeData, requestId, wrapped.__envelopeMeta);
        }
        return buildSuccessEnvelope(payload, requestId);
      })
    );
  }
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<RequestWithContext>();
    const res = ctx.getResponse<Response>();
    const requestId = req.requestId ?? crypto.randomUUID();
    const correlationId = req.correlationId ?? requestId;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    const errors: ApiErrorItem[] = [];

    if (exception instanceof DomainException) {
      status = exception.getStatus();
      errors.push({
        code: exception.errorCode,
        message: exception.message,
        field: exception.field,
        correlation_id: correlationId
      });
    } else if (exception instanceof ZodError) {
      status = HttpStatus.BAD_REQUEST;
      for (const issue of exception.issues) {
        errors.push({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: issue.message,
          field: issue.path.join('.') || undefined,
          correlation_id: correlationId
        });
      }
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      const msg =
        typeof body === 'string'
          ? body
          : typeof body === 'object' && body !== null && 'message' in body
            ? String((body as { message: unknown }).message)
            : exception.message;
      errors.push({
        code:
          status === HttpStatus.UNAUTHORIZED
            ? ERROR_CODES.UNAUTHORIZED
            : status === HttpStatus.FORBIDDEN
              ? ERROR_CODES.FORBIDDEN
              : status === HttpStatus.NOT_FOUND
                ? ERROR_CODES.NOT_FOUND
                : status === HttpStatus.CONFLICT
                  ? ERROR_CODES.CONFLICT
                  : status === HttpStatus.TOO_MANY_REQUESTS
                    ? ERROR_CODES.RATE_LIMITED
                    : ERROR_CODES.VALIDATION_ERROR,
        message: msg,
        correlation_id: correlationId
      });
    } else if (
      typeof exception === 'object' &&
      exception !== null &&
      'code' in exception &&
      typeof (exception as { code: unknown }).code === 'string'
    ) {
      const pgCode = (exception as { code: string }).code;
      if (pgCode === '23505') {
        status = HttpStatus.CONFLICT;
        errors.push({
          code: ERROR_CODES.CONFLICT,
          message: 'A record with the same unique identifier or constraint already exists.',
          correlation_id: correlationId
        });
      } else if (pgCode === '23503') {
        status = HttpStatus.BAD_REQUEST;
        errors.push({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Referenced record does not exist or cannot be removed while in use.',
          correlation_id: correlationId
        });
      } else if (pgCode === '23514' || pgCode === '22P02') {
        status = HttpStatus.BAD_REQUEST;
        errors.push({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Input violates database field or value constraints.',
          correlation_id: correlationId
        });
      } else {
        appLogger.log({
          level: 'error',
          module: 'http',
          message: 'Unhandled database/runtime exception',
          request_id: requestId,
          correlation_id: correlationId,
          details: { pgCode }
        });
        errors.push({
          code: ERROR_CODES.INTERNAL_ERROR,
          message: 'An internal error occurred. Reference the correlation ID if reporting.',
          correlation_id: correlationId
        });
      }
    } else {
      appLogger.log({
        level: 'error',
        module: 'http',
        message: exception instanceof Error ? exception.message : 'Unknown internal error',
        request_id: requestId,
        correlation_id: correlationId
      });
      errors.push({
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'An unexpected error occurred.',
        correlation_id: correlationId
      });
    }

    res.status(status).json(buildErrorEnvelope(errors, requestId));
  }
}

export function withPaginationMeta<T>(data: T, pagination: Record<string, unknown>) {
  return {
    __envelopeData: data,
    __envelopeMeta: { pagination }
  };
}
