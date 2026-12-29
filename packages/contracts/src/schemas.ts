import { z } from 'zod';
import {
  ANNOUNCEMENT_AUDIENCES,
  APPROVAL_CATEGORIES,
  ATTENDANCE_STATUSES,
  CALL_TYPES,
  CONVERSATION_TYPES
} from './enums';
import { ROLE_CODES } from './roles';

export const uuidSchema = z.string().uuid();
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date');

export const loginRequestSchema = z.object({
  identifier: z.string().trim().min(3).max(120),
  password: z.string().min(6).max(200),
  school_code: z.string().trim().min(2).max(50).optional(),
  device_id: z.string().trim().min(2).max(120).optional()
});

export const refreshRequestSchema = z.object({
  refresh_token: z.string().min(20)
});

export const createUserSchema = z.object({
  email: z.string().trim().email().max(150),
  phone: z.string().trim().min(7).max(25).optional(),
  display_name: z.string().trim().min(2).max(120),
  role_code: z.enum(ROLE_CODES),
  password: z.string().min(8).max(128),
  staff_id: uuidSchema.optional(),
  student_id: uuidSchema.optional(),
  guardian_id: uuidSchema.optional()
});

export const createStudentSchema = z.object({
  student_number: z.string().trim().min(2).max(40),
  display_name: z.string().trim().min(2).max(120),
  date_of_birth: isoDateSchema,
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED']).default('UNSPECIFIED'),
  contact_phone: z.string().trim().max(25).optional(),
  address_summary: z.string().trim().max(300).optional(),
  blood_group: z.string().trim().max(10).optional()
});

export const createGuardianSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(25).optional(),
  email: z.string().trim().email().max(150).optional(),
  relationship_default: z.string().trim().min(2).max(40).default('PARENT')
});

export const createFamilyLinkSchema = z.object({
  guardian_id: uuidSchema.optional(),
  student_id: uuidSchema,
  student_number: z.string().trim().optional(),
  relationship: z.string().trim().min(2).max(40).default('PARENT'),
  verification_note: z.string().trim().max(300).optional()
});

export const createStaffSchema = z.object({
  employee_code: z.string().trim().min(2).max(40),
  display_name: z.string().trim().min(2).max(120),
  staff_category: z.enum(['TEACHER', 'NON_TEACHING']),
  designation: z.string().trim().min(2).max(100),
  department: z.string().trim().max(80).optional(),
  joining_date: isoDateSchema.optional(),
  qualification: z.string().trim().max(120).optional()
});

export const createAdmissionSchema = z.object({
  applicant_name: z.string().trim().min(2).max(120),
  date_of_birth: isoDateSchema,
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED']).default('UNSPECIFIED'),
  target_class_id: uuidSchema,
  session_id: uuidSchema,
  guardian_name: z.string().trim().min(2).max(120),
  guardian_phone: z.string().trim().min(7).max(25),
  guardian_email: z.string().trim().email().optional(),
  notes: z.string().trim().max(500).optional()
});

export const createClassSchema = z.object({
  name: z.string().trim().min(1).max(60),
  display_order: z.number().int().min(0).max(200).default(1)
});

export const createSectionSchema = z.object({
  class_id: uuidSchema,
  session_id: uuidSchema,
  name: z.string().trim().min(1).max(30),
  capacity: z.number().int().min(1).max(200).default(40)
});

export const createSubjectSchema = z.object({
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(80)
});

export const enrollStudentSchema = z.object({
  student_id: uuidSchema,
  section_id: uuidSchema,
  session_id: uuidSchema,
  roll_number: z.string().trim().max(20).optional(),
  starts_on: isoDateSchema.optional()
});

export const submitAttendanceSchema = z.object({
  section_id: uuidSchema,
  session_id: uuidSchema,
  date: isoDateSchema,
  entries: z
    .array(
      z.object({
        enrollment_id: uuidSchema,
        status: z.enum(ATTENDANCE_STATUSES),
        remarks: z.string().trim().max(240).optional()
      })
    )
    .min(1)
});

export const attendanceCorrectionRequestSchema = z.object({
  attendance_record_id: uuidSchema,
  requested_status: z.enum(ATTENDANCE_STATUSES),
  reason: z.string().trim().min(3).max(400)
});

export const createHomeworkSchema = z.object({
  section_id: uuidSchema,
  subject_id: uuidSchema,
  session_id: uuidSchema,
  title: z.string().trim().min(2).max(180),
  instructions: z.string().trim().min(2).max(4000),
  due_at: z.string().datetime(),
  publish_now: z.boolean().default(false)
});

export const createAssignmentSchema = z.object({
  section_id: uuidSchema,
  subject_id: uuidSchema,
  session_id: uuidSchema,
  title: z.string().trim().min(2).max(180),
  instructions: z.string().trim().min(2).max(4000),
  max_marks: z.number().min(1).max(1000).default(100),
  due_at: z.string().datetime(),
  allow_late_submission: z.boolean().default(false),
  publish_now: z.boolean().default(false)
});

export const submitAssignmentSchema = z.object({
  submission_text: z.string().trim().min(1).max(8000),
  file_id: uuidSchema.optional(),
  is_draft: z.boolean().default(false)
});

export const createTimetableEntrySchema = z.object({
  version_id: uuidSchema,
  section_id: uuidSchema,
  subject_id: uuidSchema,
  teacher_id: uuidSchema,
  period_id: uuidSchema,
  day_of_week: z.number().int().min(1).max(7),
  room: z.string().trim().min(1).max(40)
});

export const createExamScheduleSchema = z.object({
  examination_id: uuidSchema,
  subject_id: uuidSchema,
  section_id: uuidSchema,
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  room: z.string().trim().min(1).max(40),
  max_marks: z.number().min(1).max(1000).default(100)
});

export const enterResultMarksSchema = z.object({
  examination_id: uuidSchema,
  student_id: uuidSchema,
  items: z
    .array(
      z.object({
        subject_id: uuidSchema,
        marks: z.number().min(0).max(1000),
        max_marks: z.number().min(1).max(1000).default(100),
        remarks: z.string().trim().max(240).optional()
      })
    )
    .min(1)
});

export const createFeeItemSchema = z.object({
  student_id: uuidSchema,
  session_id: uuidSchema,
  category: z.string().trim().min(2).max(80),
  amount: z.number().positive().max(1000000),
  due_on: isoDateSchema
});

export const collectFeePaymentSchema = z.object({
  fee_item_id: uuidSchema,
  amount: z.number().positive().max(1000000),
  payment_method: z.enum(['CASH', 'BANK_TRANSFER', 'CARD_SANDBOX', 'UPI_SANDBOX', 'CHEQUE']),
  provider_reference: z.string().trim().min(3).max(120).optional(),
  simulate_outcome: z.enum(['SUCCESSFUL', 'FAILED', 'CANCELLED', 'PENDING']).default('SUCCESSFUL')
});

export const createPaymentIntentSchema = z.object({
  fee_item_id: uuidSchema,
  provider: z.enum(['sandbox_pay']).default('sandbox_pay')
});

export const createApprovalRequestSchema = z.object({
  category: z.enum(APPROVAL_CATEGORIES),
  source_record_type: z.string().trim().min(2).max(60),
  source_record_id: uuidSchema,
  amount_involved: z.number().min(0).max(10000000).optional(),
  summary: z.string().trim().min(3).max(500)
});

export const decideApprovalSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'RETURNED']),
  remarks: z.string().trim().min(2).max(500),
  expected_version: z.number().int().positive().optional()
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(3).max(6000),
  category: z.string().trim().min(2).max(50).default('GENERAL'),
  target_audience: z.enum(ANNOUNCEMENT_AUDIENCES),
  scheduled_for: z.string().datetime().optional(),
  expires_at: z.string().datetime().optional(),
  publish_now: z.boolean().default(false)
});

export const createConversationSchema = z.object({
  type: z.enum(CONVERSATION_TYPES),
  student_id: uuidSchema.optional(),
  target_user_id: uuidSchema.optional(),
  subject: z.string().trim().min(2).max(160),
  initial_message: z.string().trim().min(1).max(2000).optional()
});

export const sendMessageSchema = z.object({
  client_message_id: z.string().trim().min(4).max(120),
  body: z.string().trim().min(1).max(4000),
  attachment_file_id: uuidSchema.optional()
});

export const createCallSchema = z.object({
  call_type: z.enum(CALL_TYPES).default('AUDIO')
});

export const moderationReportSchema = z.object({
  message_id: uuidSchema.optional(),
  reason: z.string().trim().min(3).max(500)
});
