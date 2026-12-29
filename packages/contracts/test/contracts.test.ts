import { describe, expect, it } from 'vitest';
import {
  ADMISSION_TRANSITIONS,
  PERMISSIONS,
  ROLE_PERMISSION_MAP,
  buildErrorEnvelope,
  buildSuccessEnvelope,
  canTransition,
  roleHasPermission
} from '../src';

describe('@smart-school/contracts', () => {
  it('enforces Director inheritance over Administrator without granting B4 Admin assignment management', () => {
    for (const perm of ROLE_PERMISSION_MAP.ADMINISTRATOR) {
      expect(roleHasPermission('DIRECTOR', perm)).toBe(true);
    }
    expect(roleHasPermission('ADMINISTRATOR', PERMISSIONS.ASSIGNMENT_TEACHER_MANAGE)).toBe(false);
    expect(roleHasPermission('TEACHER', PERMISSIONS.ASSIGNMENT_TEACHER_MANAGE)).toBe(true);
    expect(roleHasPermission('DIRECTOR', PERMISSIONS.APPROVALS_DECIDE_DIRECTOR)).toBe(true);
    expect(roleHasPermission('ADMINISTRATOR', PERMISSIONS.APPROVALS_DECIDE_DIRECTOR)).toBe(false);
  });

  it('prevents invalid state transitions such as converting a REJECTED admission', () => {
    expect(canTransition(ADMISSION_TRANSITIONS, 'APPROVED', 'CONVERTED')).toBe(true);
    expect(canTransition(ADMISSION_TRANSITIONS, 'REJECTED', 'CONVERTED')).toBe(false);
    expect(canTransition(ADMISSION_TRANSITIONS, 'SUBMITTED', 'CONVERTED')).toBe(false);
  });

  it('builds consistent API envelopes with data, meta, request_id, and errors', () => {
    const ok = buildSuccessEnvelope({ ok: true }, 'req-123');
    expect(ok.data).toEqual({ ok: true });
    expect(ok.request_id).toBe('req-123');
    expect(ok.errors).toEqual([]);

    const err = buildErrorEnvelope(
      [{ code: 'AUTH_FORBIDDEN', message: 'Denied', correlation_id: 'corr-1' }],
      'req-124'
    );
    expect(err.data).toBeNull();
    expect(err.errors[0]?.code).toBe('AUTH_FORBIDDEN');
  });
});
