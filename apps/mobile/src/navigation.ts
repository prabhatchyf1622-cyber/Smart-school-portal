import { RoleCode } from '@smart-school/contracts';

export type MobileScreenId =
  | 'HOME'
  | 'CHILDREN'
  | 'CLASSES'
  | 'ATTENDANCE'
  | 'HOMEWORK'
  | 'ASSIGNMENTS'
  | 'MATERIALS'
  | 'TIMETABLE'
  | 'RESULTS'
  | 'FEES'
  | 'ANNOUNCEMENTS'
  | 'MESSAGES'
  | 'SETTINGS';

export interface MobileNavItem {
  id: MobileScreenId;
  label: string;
  screenContractId: string;
}

export const PARENT_MOBILE_NAV: MobileNavItem[] = [
  { id: 'HOME', label: 'Home', screenContractId: 'CON-HOME-P' },
  { id: 'CHILDREN', label: 'My Children', screenContractId: 'CON-CHILDREN' },
  { id: 'ATTENDANCE', label: 'Attendance', screenContractId: 'CON-ATT-P' },
  { id: 'HOMEWORK', label: 'Homework', screenContractId: 'CON-HW-P' },
  { id: 'ASSIGNMENTS', label: 'Assignments', screenContractId: 'CON-ASSIGN-S' },
  { id: 'RESULTS', label: 'Results', screenContractId: 'CON-RESULT-P' },
  { id: 'FEES', label: 'Fees & Receipts', screenContractId: 'CON-FEE-P' },
  { id: 'ANNOUNCEMENTS', label: 'Notices', screenContractId: 'CON-HOME-P' },
  { id: 'MESSAGES', label: 'Messages', screenContractId: 'CON-COMM' },
  { id: 'SETTINGS', label: 'Settings', screenContractId: 'CON-SET' }
];

export const STUDENT_MOBILE_NAV: MobileNavItem[] = [
  { id: 'HOME', label: 'Home', screenContractId: 'CON-HOME-S' },
  { id: 'CLASSES', label: 'My Classes', screenContractId: 'CON-CLASS-S' },
  { id: 'ATTENDANCE', label: 'Attendance', screenContractId: 'CON-ATT-P' },
  { id: 'HOMEWORK', label: 'Homework', screenContractId: 'CON-HW-S' },
  { id: 'ASSIGNMENTS', label: 'Assignments', screenContractId: 'CON-ASSIGN-S' },
  { id: 'MATERIALS', label: 'Materials', screenContractId: 'CON-MATERIAL-S' },
  { id: 'TIMETABLE', label: 'Timetable', screenContractId: 'CON-TT-S' },
  { id: 'RESULTS', label: 'Results', screenContractId: 'CON-RESULT-S' },
  { id: 'ANNOUNCEMENTS', label: 'Notices', screenContractId: 'CON-HOME-S' },
  { id: 'MESSAGES', label: 'Messages', screenContractId: 'CON-COMM' },
  { id: 'SETTINGS', label: 'Settings', screenContractId: 'CON-SET' }
];

export function resolveMobileNav(role: RoleCode): MobileNavItem[] {
  return role === 'PARENT' ? PARENT_MOBILE_NAV : STUDENT_MOBILE_NAV;
}

/**
 * Resolves approved deep links (e.g. smartschool://parent/results) safely.
 * Backend re-validates authorization; deep links never grant extra access.
 */
export function resolveDeepLink(url: string): MobileScreenId | null {
  const path = url.replace(/^smartschool:\/\//i, '/').split('?')[0] ?? '';
  if (path.includes('/children')) return 'CHILDREN';
  if (path.includes('/attendance')) return 'ATTENDANCE';
  if (path.includes('/homework')) return 'HOMEWORK';
  if (path.includes('/assignments')) return 'ASSIGNMENTS';
  if (path.includes('/materials')) return 'MATERIALS';
  if (path.includes('/timetable')) return 'TIMETABLE';
  if (path.includes('/results')) return 'RESULTS';
  if (path.includes('/fees')) return 'FEES';
  if (path.includes('/conversations') || path.includes('/messages')) return 'MESSAGES';
  if (path.includes('/settings')) return 'SETTINGS';
  if (path.includes('/classes')) return 'CLASSES';
  if (path.includes('/home')) return 'HOME';
  return null;
}
