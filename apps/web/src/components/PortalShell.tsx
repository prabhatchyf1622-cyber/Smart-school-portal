'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  Home,
  Layers,
  LogOut,
  Megaphone,
  MessageSquare,
  Search,
  Settings,
  UserCog,
  Users,
  Wallet
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

interface NavEntry {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const ADMIN_NAV: NavEntry[] = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: <Home size={16} /> },
  { label: 'Students', href: '/admin/students', icon: <GraduationCap size={16} /> },
  { label: 'Teachers & Staff', href: '/admin/teachers-staff', icon: <Users size={16} /> },
  { label: 'Admissions', href: '/admin/admissions', icon: <ClipboardCheck size={16} /> },
  { label: 'Classes & Sections', href: '/admin/classes-sections', icon: <Layers size={16} /> },
  { label: 'Academic Management', href: '/admin/academic', icon: <BookOpen size={16} /> },
  { label: 'Fees & Finance', href: '/admin/fees-finance', icon: <Wallet size={16} /> },
  { label: 'Reports & Analytics', href: '/admin/reports', icon: <FileSpreadsheet size={16} /> },
  { label: 'Announcements', href: '/admin/announcements', icon: <Megaphone size={16} /> },
  { label: 'Approvals', href: '/admin/approvals', icon: <CheckSquare size={16} /> },
  { label: 'User Management', href: '/admin/users', icon: <UserCog size={16} /> },
  { label: 'Activity Logs', href: '/admin/activity-logs', icon: <Activity size={16} /> },
  { label: 'School Settings', href: '/admin/settings', icon: <Settings size={16} /> },
  { label: 'Communications', href: '/admin/communications', icon: <MessageSquare size={16} /> }
];

const TEACHER_NAV: NavEntry[] = [
  { label: 'Dashboard', href: '/teacher/dashboard', icon: <Home size={16} /> },
  { label: 'My Classes & Sections', href: '/teacher/classes', icon: <Layers size={16} /> },
  { label: 'Attendance', href: '/teacher/attendance', icon: <ClipboardCheck size={16} /> },
  { label: 'Digital Class Register', href: '/teacher/register', icon: <BookOpen size={16} /> },
  { label: 'Homework', href: '/teacher/homework', icon: <CheckSquare size={16} /> },
  { label: 'Assignments', href: '/teacher/assignments', icon: <FileSpreadsheet size={16} /> },
  { label: 'Study Materials', href: '/teacher/materials', icon: <BookOpen size={16} /> },
  { label: 'Examinations & Results', href: '/teacher/exams-results', icon: <GraduationCap size={16} /> },
  { label: 'Timetable', href: '/teacher/timetable', icon: <CalendarDays size={16} /> },
  { label: 'Announcements', href: '/teacher/announcements', icon: <Megaphone size={16} /> },
  { label: 'Communications', href: '/teacher/communications', icon: <MessageSquare size={16} /> },
  { label: 'My Profile', href: '/teacher/profile', icon: <UserCog size={16} /> }
];

const PARENT_NAV: NavEntry[] = [
  { label: 'Home', href: '/parent/home', icon: <Home size={16} /> },
  { label: 'My Children', href: '/parent/children', icon: <Users size={16} /> },
  { label: 'Attendance', href: '/parent/attendance', icon: <ClipboardCheck size={16} /> },
  { label: 'Homework', href: '/parent/homework', icon: <BookOpen size={16} /> },
  { label: 'Assignments', href: '/parent/assignments', icon: <CheckSquare size={16} /> },
  { label: 'Examinations & Results', href: '/parent/results', icon: <GraduationCap size={16} /> },
  { label: 'Fees & Receipts', href: '/parent/fees', icon: <Wallet size={16} /> },
  { label: 'Announcements', href: '/parent/announcements', icon: <Megaphone size={16} /> },
  { label: 'Messages', href: '/consumer/conversations', icon: <MessageSquare size={16} /> },
  { label: 'Profile & Settings', href: '/consumer/settings', icon: <Settings size={16} /> }
];

const STUDENT_NAV: NavEntry[] = [
  { label: 'Home', href: '/student/home', icon: <Home size={16} /> },
  { label: 'My Classes', href: '/student/classes', icon: <Layers size={16} /> },
  { label: 'Attendance', href: '/student/attendance', icon: <ClipboardCheck size={16} /> },
  { label: 'Homework', href: '/student/homework', icon: <BookOpen size={16} /> },
  { label: 'Assignments', href: '/student/assignments', icon: <CheckSquare size={16} /> },
  { label: 'Study Materials', href: '/student/materials', icon: <BookOpen size={16} /> },
  { label: 'Timetable', href: '/student/timetable', icon: <CalendarDays size={16} /> },
  { label: 'Examinations & Results', href: '/student/results', icon: <GraduationCap size={16} /> },
  { label: 'Announcements', href: '/student/announcements', icon: <Megaphone size={16} /> },
  { label: 'Messages', href: '/consumer/conversations', icon: <MessageSquare size={16} /> },
  { label: 'Profile & Settings', href: '/consumer/settings', icon: <Settings size={16} /> }
];

interface NotificationItem {
  id: string;
  title: string;
  safe_preview: string;
  deep_link: string;
  read_at: string | null;
  created_at: string;
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const { me, loading, wakingUp, selectedChildId, setSelectedChildId, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    students: Array<{ id: string; student_number: string; display_name: string }>;
    staff: Array<{ id: string; employee_code: string; display_name: string }>;
    classes: Array<{ id: string; name: string }>;
    admissions: Array<{ id: string; application_number: string; applicant_name: string }>;
  } | null>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!loading && !me) {
      router.replace('/login');
    }
  }, [loading, me, router]);

  useEffect(() => {
    if (!me) return;
    apiRequest<{ unread_count: number; notifications: NotificationItem[] }>('/notifications')
      .then((res) => {
        setUnreadCount(res.unread_count);
        setNotifications(res.notifications);
      })
      .catch(() => {});
  }, [me, pathname]);

  useEffect(() => {
    if (!me || searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      apiRequest<typeof searchResults>(`/search?q=${encodeURIComponent(searchQuery)}`)
        .then((res) => setSearchResults(res))
        .catch(() => setSearchResults(null));
    }, 250);
    return () => clearTimeout(timer);
  }, [me, searchQuery]);

  if (loading || !me) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: 'var(--ink-muted)' }}>
        Verifying authenticated school session...
      </div>
    );
  }

  const role = me.user.role;
  const navItems =
    role === 'DIRECTOR' || role === 'ADMINISTRATOR'
      ? ADMIN_NAV
      : role === 'TEACHER'
        ? TEACHER_NAV
        : role === 'PARENT'
          ? PARENT_NAV
          : STUDENT_NAV;

  const isProducer = role === 'DIRECTOR' || role === 'ADMINISTRATOR' || role === 'TEACHER';

  async function toggleNotifRead(n: NotificationItem) {
    const endpoint = n.read_at ? `/notifications/${n.id}/unread` : `/notifications/${n.id}/read`;
    await apiRequest(endpoint, { method: 'POST' });
    const refreshed = await apiRequest<{ unread_count: number; notifications: NotificationItem[] }>(
      '/notifications'
    );
    setUnreadCount(refreshed.unread_count);
    setNotifications(refreshed.notifications);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/ava-logo.png"
              alt="The Alupi Vidyapeeth Academy Logo"
              width={40}
              height={40}
              style={{ borderRadius: 8, objectFit: 'contain', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <h2 style={{ fontSize: 13.5, lineHeight: 1.25 }}>The Alupi Vidyapeeth Academy</h2>
              <p style={{ marginTop: 2, fontSize: 11 }}>New Area, Rafiganj</p>
            </div>
          </div>
          <p style={{ marginTop: 8 }}>
            Session: <strong>{me.active_academic_session?.name ?? 'N/A'}</strong> &bull; {role}
          </p>
        </div>

        {role === 'PARENT' && me.linked_children.length > 0 && (
          <div style={{ marginBottom: 10, padding: '6px 8px', background: 'rgba(255,255,255,0.08)', borderRadius: 8 }}>
            <label style={{ fontSize: 11, color: '#cbd5e1', display: 'block', marginBottom: 4 }}>
              Selected Linked Child
            </label>
            <select
              value={selectedChildId ?? ''}
              onChange={(e) => setSelectedChildId(e.target.value)}
              style={{ width: '100%', padding: 6, borderRadius: 6, fontSize: 12.5 }}
            >
              {me.linked_children.map((child) => (
                <option key={child.student_id} value={child.student_id}>
                  {child.display_name} ({child.student_number})
                </option>
              ))}
            </select>
          </div>
        )}

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={`nav-item ${active ? 'active' : ''}`}>
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/ava-logo.png"
              alt="AVA Logo"
              width={28}
              height={28}
              style={{ objectFit: 'contain', flexShrink: 0 }}
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--navy)' }}>
                {isProducer ? 'The Alupi Vidyapeeth Academy' : 'Family & Student Portal'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                Signed in as {role === 'DIRECTOR' ? 'Director' : me.user.display_name} ({role})
              </div>
            </div>
          </div>

          {isProducer && (
            <div className="search-box">
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: 10, color: 'var(--ink-muted)' }}
              />
              <input
                type="search"
                placeholder="Search students, staff, classes, admissions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchResults && (
                <div className="search-dropdown">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ fontSize: 12 }}>Search Results</strong>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => setSearchQuery('')}
                    >
                      Close
                    </button>
                  </div>
                  {searchResults.students.map((s) => (
                    <Link
                      key={s.id}
                      href="/admin/students"
                      onClick={() => setSearchQuery('')}
                      style={{ display: 'block', padding: '4px 0', fontSize: 13 }}
                    >
                      Student: {s.display_name} ({s.student_number})
                    </Link>
                  ))}
                  {searchResults.staff.map((st) => (
                    <Link
                      key={st.id}
                      href="/admin/teachers-staff"
                      onClick={() => setSearchQuery('')}
                      style={{ display: 'block', padding: '4px 0', fontSize: 13 }}
                    >
                      Staff: {st.display_name} ({st.employee_code})
                    </Link>
                  ))}
                  {searchResults.classes.map((cl) => (
                    <Link
                      key={cl.id}
                      href="/admin/classes-sections"
                      onClick={() => setSearchQuery('')}
                      style={{ display: 'block', padding: '4px 0', fontSize: 13 }}
                    >
                      Class: {cl.name}
                    </Link>
                  ))}
                  {searchResults.admissions.map((ad) => (
                    <Link
                      key={ad.id}
                      href="/admin/admissions"
                      onClick={() => setSearchQuery('')}
                      style={{ display: 'block', padding: '4px 0', fontSize: 13 }}
                    >
                      Admission: {ad.applicant_name} ({ad.application_number})
                    </Link>
                  ))}
                  {searchResults.students.length === 0 &&
                    searchResults.staff.length === 0 &&
                    searchResults.classes.length === 0 &&
                    searchResults.admissions.length === 0 && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>No matching records.</div>
                    )}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
            >
              <Bell size={16} />
              <span>{unreadCount}</span>
            </button>

            {notifOpen && (
              <div
                className="search-dropdown"
                style={{ width: 340, right: 0, left: 'auto', top: 'calc(100% + 8px)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <strong>Notifications ({unreadCount} unread)</strong>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setNotifOpen(false)}
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>No notifications yet.</p>
                ) : (
                  notifications.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '8px 0',
                        borderBottom: '1px solid var(--border)',
                        fontSize: 12.5
                      }}
                    >
                      <div style={{ fontWeight: n.read_at ? 500 : 700 }}>{n.title}</div>
                      <div style={{ color: 'var(--ink-muted)', margin: '2px 0 6px' }}>{n.safe_preview}</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Link
                          href={n.deep_link}
                          className="badge badge-info"
                          onClick={() => setNotifOpen(false)}
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          className="badge"
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() => void toggleNotifRead(n)}
                        >
                          {n.read_at ? 'Mark Unread' : 'Mark Read'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            <Link
              href={
                role === 'TEACHER'
                  ? '/teacher/profile'
                  : isProducer
                    ? '/admin/settings'
                    : '/consumer/settings'
              }
              className="btn"
            >
              <Settings size={15} />
              <span>Account</span>
            </Link>

            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await logout();
                router.push('/login');
              }}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {wakingUp && (
          <div className="alert alert-warning" style={{ margin: '12px 24px 0' }}>
            Waking up the demonstration backend service... Free hosting instances sleep after inactivity. Retrying automatically.
          </div>
        )}

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
