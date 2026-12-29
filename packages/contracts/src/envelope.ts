export interface ApiErrorItem {
  code: string;
  message: string;
  field?: string;
  correlation_id: string;
}

export interface PaginationMeta {
  next_cursor: string | null;
  has_more: boolean;
  limit: number;
  total_count?: number;
}

export interface ApiMeta {
  timestamp: string;
  pagination?: PaginationMeta;
  [key: string]: unknown;
}

export interface ApiResponse<T> {
  data: T | null;
  meta: ApiMeta;
  request_id: string;
  errors: ApiErrorItem[];
}

export const ERROR_CODES = {
  UNAUTHORIZED: 'AUTH_UNAUTHORIZED',
  FORBIDDEN: 'AUTH_FORBIDDEN',
  ACCOUNT_INACTIVE: 'AUTH_ACCOUNT_INACTIVE',
  RATE_LIMITED: 'RATE_LIMITED',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  DUPLICATE_OPERATION: 'DUPLICATE_OPERATION',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  TIMETABLE_CONFLICT: 'TIMETABLE_CONFLICT',
  EXAM_CONFLICT: 'EXAM_CONFLICT',
  UNSAFE_FILE: 'UNSAFE_FILE',
  MODERATION_BLOCKED: 'MODERATION_BLOCKED',
  INTERNAL_ERROR: 'INTERNAL_ERROR'
} as const;

export function buildSuccessEnvelope<T>(
  data: T,
  requestId: string,
  meta: Record<string, unknown> = {}
): ApiResponse<T> {
  return {
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta
    },
    request_id: requestId,
    errors: []
  };
}

export function buildErrorEnvelope(
  errors: ApiErrorItem[],
  requestId: string,
  meta: Record<string, unknown> = {}
): ApiResponse<null> {
  return {
    data: null,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta
    },
    request_id: requestId,
    errors
  };
}
