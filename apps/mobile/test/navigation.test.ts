import { describe, expect, it } from 'vitest';
import { PARENT_MOBILE_NAV, STUDENT_MOBILE_NAV, resolveDeepLink } from '../src/navigation';

describe('@smart-school/mobile navigation & deep-link contract', () => {
  it('provides approved separate navigation sets for Parent and Student', () => {
    expect(PARENT_MOBILE_NAV.some((n) => n.id === 'CHILDREN')).toBe(true);
    expect(PARENT_MOBILE_NAV.some((n) => n.id === 'FEES')).toBe(true);
    expect(STUDENT_MOBILE_NAV.some((n) => n.id === 'CLASSES')).toBe(true);
    expect(STUDENT_MOBILE_NAV.some((n) => n.id === 'FEES')).toBe(false);
    expect(STUDENT_MOBILE_NAV.some((n) => n.id === 'CHILDREN')).toBe(false);
  });

  it('resolves Consumer deep links accurately without granting extra permissions', () => {
    expect(resolveDeepLink('smartschool://parent/results')).toBe('RESULTS');
    expect(resolveDeepLink('smartschool://parent/fees/123')).toBe('FEES');
    expect(resolveDeepLink('smartschool://student/assignments')).toBe('ASSIGNMENTS');
    expect(resolveDeepLink('smartschool://consumer/conversations')).toBe('MESSAGES');
    expect(resolveDeepLink('smartschool://unknown/path')).toBeNull();
  });
});
