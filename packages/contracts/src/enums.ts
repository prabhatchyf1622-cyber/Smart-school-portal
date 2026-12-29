export const ACCOUNT_STATUSES = ['ACTIVE', 'INACTIVE', 'LOCKED', 'ARCHIVED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const RECORD_STATUSES = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const SESSION_STATES = ['PLANNED', 'ACTIVE', 'CLOSED', 'ARCHIVED'] as const;
export type SessionState = (typeof SESSION_STATES)[number];

export const FAMILY_LINK_STATES = [
  'PENDING',
  'ACTIVE',
  'REJECTED',
  'SUSPENDED',
  'REMOVED'
] as const;
export type FamilyLinkState = (typeof FAMILY_LINK_STATES)[number];

export const ADMISSION_STATES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
  'CONVERTED'
] as const;
export type AdmissionState = (typeof ADMISSION_STATES)[number];

/**
 * Attendance statuses are strictly distinct from submission states.
 * NOT_SUBMITTED is a submission state and must NEVER be converted to ABSENT.
 */
export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'LEAVE'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_SUBMISSION_STATES = [
  'NOT_SUBMITTED',
  'OPEN',
  'SUBMITTED',
  'CORRECTION_REQUESTED',
  'CORRECTED'
] as const;
export type AttendanceSubmissionState = (typeof ATTENDANCE_SUBMISSION_STATES)[number];

export const PUBLICATION_STATES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type PublicationState = (typeof PUBLICATION_STATES)[number];

export const ASSIGNMENT_SUBMISSION_STATES = [
  'NOT_SUBMITTED',
  'DRAFT',
  'SUBMITTED',
  'LATE',
  'RETURNED',
  'GRADED',
  'CORRECTION_REQUIRED'
] as const;
export type AssignmentSubmissionState = (typeof ASSIGNMENT_SUBMISSION_STATES)[number];

export const EXAM_SCHEDULE_STATES = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'REVISED',
  'ARCHIVED'
] as const;
export type ExamScheduleState = (typeof EXAM_SCHEDULE_STATES)[number];

export const RESULT_STATES = [
  'DRAFT',
  'ENTERED',
  'VERIFIED',
  'PUBLISHED',
  'CORRECTED'
] as const;
export type ResultState = (typeof RESULT_STATES)[number];

export const TIMETABLE_STATES = ['DRAFT', 'PUBLISHED', 'SUPERSEDED', 'ARCHIVED'] as const;
export type TimetableState = (typeof TIMETABLE_STATES)[number];

export const FEE_ITEM_STATES = [
  'PENDING',
  'PARTIAL',
  'PAID',
  'OVERDUE',
  'WAIVED',
  'CANCELLED'
] as const;
export type FeeItemState = (typeof FEE_ITEM_STATES)[number];

export const PAYMENT_STATES = [
  'PENDING',
  'SUCCESSFUL',
  'FAILED',
  'CANCELLED',
  'REFUNDED'
] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];

export const APPROVAL_STATES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'RETURNED',
  'WITHDRAWN'
] as const;
export type ApprovalState = (typeof APPROVAL_STATES)[number];

export const APPROVAL_CATEGORIES = [
  'ADMISSION_APPROVAL',
  'FEE_CONCESSION',
  'FEE_REFUND',
  'EXPENSE_APPROVAL',
  'STAFF_LEAVE',
  'ATTENDANCE_CORRECTION',
  'OTHER_ADMINISTRATIVE'
] as const;
export type ApprovalCategory = (typeof APPROVAL_CATEGORIES)[number];

export const ANNOUNCEMENT_STATES = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'EXPIRED',
  'ARCHIVED'
] as const;
export type AnnouncementState = (typeof ANNOUNCEMENT_STATES)[number];

export const ANNOUNCEMENT_AUDIENCES = [
  'ALL',
  'STAFF',
  'TEACHERS',
  'PARENTS',
  'STUDENTS'
] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const CONVERSATION_TYPES = [
  'support_request',
  'parent_admin',
  'parent_director',
  'parent_teacher',
  'student_teacher',
  'group_notice'
] as const;
export type ConversationType = (typeof CONVERSATION_TYPES)[number];

export const CONVERSATION_STATES = ['OPEN', 'ACTIVE', 'RESOLVED', 'CLOSED', 'ARCHIVED'] as const;
export type ConversationState = (typeof CONVERSATION_STATES)[number];

export const MESSAGE_STATES = [
  'created',
  'sent',
  'delivered',
  'read',
  'edited',
  'retracted',
  'rejected',
  'quarantined'
] as const;
export type MessageState = (typeof MESSAGE_STATES)[number];

export const CALL_TYPES = ['AUDIO', 'VIDEO'] as const;
export type CallType = (typeof CALL_TYPES)[number];

export const CALL_STATES = [
  'INITIATED',
  'RINGING',
  'ACTIVE',
  'ENDED',
  'DECLINED',
  'MISSED',
  'EXPIRED'
] as const;
export type CallState = (typeof CALL_STATES)[number];

export const FILE_SCAN_STATES = ['PENDING', 'CLEAN', 'QUARANTINED', 'REJECTED'] as const;
export type FileScanState = (typeof FILE_SCAN_STATES)[number];

export const ADMISSION_TRANSITIONS: Record<AdmissionState, readonly AdmissionState[]> = {
  DRAFT: ['SUBMITTED', 'WITHDRAWN'],
  SUBMITTED: ['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'WITHDRAWN'],
  APPROVED: ['CONVERTED'],
  REJECTED: [],
  WITHDRAWN: [],
  CONVERTED: []
};

export const RESULT_TRANSITIONS: Record<ResultState, readonly ResultState[]> = {
  DRAFT: ['ENTERED'],
  ENTERED: ['VERIFIED', 'ENTERED'],
  VERIFIED: ['PUBLISHED', 'ENTERED'],
  PUBLISHED: ['CORRECTED'],
  CORRECTED: ['VERIFIED', 'PUBLISHED', 'CORRECTED']
};

export const EXAM_SCHEDULE_TRANSITIONS: Record<ExamScheduleState, readonly ExamScheduleState[]> = {
  DRAFT: ['SCHEDULED', 'PUBLISHED', 'ARCHIVED'],
  SCHEDULED: ['PUBLISHED', 'DRAFT', 'ARCHIVED'],
  PUBLISHED: ['REVISED', 'ARCHIVED'],
  REVISED: ['PUBLISHED', 'REVISED', 'ARCHIVED'],
  ARCHIVED: []
};

export const APPROVAL_TRANSITIONS: Record<ApprovalState, readonly ApprovalState[]> = {
  PENDING: ['APPROVED', 'REJECTED', 'RETURNED', 'WITHDRAWN'],
  RETURNED: ['PENDING', 'WITHDRAWN'],
  APPROVED: [],
  REJECTED: [],
  WITHDRAWN: []
};

export const ANNOUNCEMENT_TRANSITIONS: Record<AnnouncementState, readonly AnnouncementState[]> = {
  DRAFT: ['SCHEDULED', 'PUBLISHED', 'ARCHIVED'],
  SCHEDULED: ['PUBLISHED', 'DRAFT', 'ARCHIVED'],
  PUBLISHED: ['EXPIRED', 'ARCHIVED'],
  EXPIRED: ['ARCHIVED'],
  ARCHIVED: []
};

export function canTransition<T extends string>(
  table: Record<T, readonly T[]>,
  from: T,
  to: T
): boolean {
  const allowed = table[from];
  return Array.isArray(allowed) && allowed.includes(to);
}
