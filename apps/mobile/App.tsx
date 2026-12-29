import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AttendanceStatus, ConversationType, RoleCode } from '@smart-school/contracts';
import {
  clearTokens,
  getAccessToken,
  getMobileWsUrl,
  mobileApiRequest,
  saveTokens
} from './src/api';
import { MobileScreenId, resolveMobileNav } from './src/navigation';

interface MeState {
  user: {
    id: string;
    display_name: string;
    email: string;
    role: RoleCode;
  };
  school: { display_name: string } | null;
  active_academic_session: { name: string } | null;
  linked_children: Array<{ student_id: string; display_name: string; student_number: string }>;
}

interface HomePayload {
  has_linked_student: boolean;
  last_refreshed_at: string;
  student: {
    id: string;
    display_name: string;
    student_number: string;
    class_name: string | null;
    section_name: string | null;
    session_name: string | null;
  } | null;
  attendance_summary?: { total_days: number; PRESENT: number; ABSENT: number; LATE: number };
  due_homework?: Array<{ id: string; title: string; subject_name: string; due_at: string }>;
  assignments?: Array<{ id: string; title: string; subject_name: string; submission_state: string }>;
  timetable_preview?: Array<{ day_of_week: number; period_label: string; subject_name: string; room: string }>;
  published_results?: Array<{ id: string; examination_name: string; percentage: string; overall_grade: string }>;
  fee_summary?: { paid_total: string; due_total: string } | null;
  announcements?: Array<{ id: string; title: string; category: string }>;
}

interface ConversationItem {
  id: string;
  subject: string;
  type: string;
  state: string;
}

interface MessageItem {
  id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  sent_at: string;
}

interface AttendanceRecordRow {
  id: string;
  date: string;
  status: AttendanceStatus;
  submission_state: string;
  remarks: string | null;
}

interface FeeDetailPayload {
  sandbox_notice: string;
  summary: { total_collected: number; total_pending: number; total_overdue: number } | null;
  fee_items: Array<{
    id: string;
    category: string;
    amount: string;
    paid_amount: string;
    concession_amount: string;
    due_on: string;
    state: string;
  }>;
  receipts: Array<{ id: string; receipt_number: string; amount: string; issued_at: string }>;
}

interface StudyMaterialRow {
  id: string;
  title: string;
  description: string | null;
  subject_name: string;
  teacher_name: string;
  file_id?: string | null;
}

export default function App() {
  const [me, setMe] = useState<MeState | null>(null);
  const [booting, setBooting] = useState(true);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [activeScreen, setActiveScreen] = useState<MobileScreenId>('HOME');
  const [homeData, setHomeData] = useState<HomePayload | null>(null);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [screenNotice, setScreenNotice] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Interactive Consumer feature state
  const [attRecords, setAttRecords] = useState<AttendanceRecordRow[]>([]);
  const [corrRecordId, setCorrRecordId] = useState<string>('');
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('LATE');
  const [corrReason, setCorrReason] = useState('');

  const [assignmentDrafts, setAssignmentDrafts] = useState<Record<string, string>>({});
  const [linkStudentNumber, setLinkStudentNumber] = useState('');
  const [materials, setMaterials] = useState<StudyMaterialRow[]>([]);

  const [feeDetail, setFeeDetail] = useState<FeeDetailPayload | null>(null);
  const [pendingIntent, setPendingIntent] = useState<{
    provider_reference: string;
    amount: number;
    sandbox_test_webhook_signature: string;
  } | null>(null);

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [msgInput, setMsgInput] = useState('');
  const [newConvSubject, setNewConvSubject] = useState('');
  const [newConvType, setNewConvType] = useState<ConversationType>('support_request');
  const [wsConnected, setWsConnected] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadMe = useCallback(async () => {
    try {
      const token = await getAccessToken();
      if (!token) {
        setMe(null);
        return;
      }
      const data = await mobileApiRequest<MeState>('/me');
      if (data.user.role !== 'PARENT' && data.user.role !== 'STUDENT') {
        await clearTokens();
        setAuthError('This mobile app is for Parent & Student accounts. Producer roles use the Administrative Website.');
        setMe(null);
        return;
      }
      setMe(data);
      if (data.linked_children.length > 0) {
        setSelectedChildId((prev) => prev ?? data.linked_children[0]!.student_id);
      }
    } catch {
      await clearTokens();
      setMe(null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const loadConsumerHome = useCallback(async () => {
    if (!me) return;
    setLoadingData(true);
    try {
      const qs = me.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      const res = await mobileApiRequest<HomePayload>(`/consumer/home${qs}`);
      setHomeData(res);
      setScreenError(null);
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Unable to fetch records.');
    } finally {
      setLoadingData(false);
    }
  }, [me, selectedChildId]);

  const loadAttendanceDetails = useCallback(async () => {
    if (!me) return;
    try {
      const qs = me.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      const res = await mobileApiRequest<{ records: AttendanceRecordRow[] }>(`/attendance${qs}`);
      setAttRecords(res.records);
      if (res.records[0]) {
        setCorrRecordId((prev) => (prev && res.records.some((r) => r.id === prev) ? prev : res.records[0]!.id));
      }
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Unable to load attendance records.');
    }
  }, [me, selectedChildId]);

  const loadFeeDetails = useCallback(async () => {
    if (!me || me.user.role !== 'PARENT') return;
    try {
      const qs = selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      const res = await mobileApiRequest<FeeDetailPayload>(`/fees${qs}`);
      setFeeDetail(res);
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Unable to load fee records.');
    }
  }, [me, selectedChildId]);

  const loadMaterials = useCallback(async () => {
    if (!me) return;
    try {
      const qs = me.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      const res = await mobileApiRequest<StudyMaterialRow[]>(`/study-materials${qs}`);
      setMaterials(res);
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Unable to load study materials.');
    }
  }, [me, selectedChildId]);

  const loadChat = useCallback(async () => {
    if (!me) return;
    try {
      const list = await mobileApiRequest<ConversationItem[]>('/conversations');
      setConversations(list);
      const targetId = activeConvId ?? list[0]?.id ?? null;
      if (targetId) {
        setActiveConvId(targetId);
        const thread = await mobileApiRequest<{ messages: MessageItem[] }>(`/conversations/${targetId}/messages`);
        setMessages(thread.messages);
      }
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Failed to load chat.');
    }
  }, [me, activeConvId]);

  useEffect(() => {
    if (!me) return;
    setScreenNotice(null);
    void loadConsumerHome();
    if (activeScreen === 'ATTENDANCE') void loadAttendanceDetails();
    if (activeScreen === 'FEES') void loadFeeDetails();
    if (activeScreen === 'MATERIALS') void loadMaterials();
    if (activeScreen === 'MESSAGES') void loadChat();
  }, [me, activeScreen, loadConsumerHome, loadAttendanceDetails, loadFeeDetails, loadMaterials, loadChat]);

  useEffect(() => {
    if (!me || activeScreen !== 'MESSAGES') return;
    let ws: WebSocket | null = null;
    let active = true;

    void getAccessToken().then((token) => {
      if (!token || !active) return;
      ws = new WebSocket(getMobileWsUrl(token));
      ws.onopen = () => active && setWsConnected(true);
      ws.onclose = () => active && setWsConnected(false);
      ws.onmessage = () => {
        if (active) void loadChat();
      };
    });

    return () => {
      active = false;
      ws?.close();
    };
  }, [me, activeScreen, loadChat]);

  async function handleLogin() {
    setAuthError(null);
    try {
      const res = await mobileApiRequest<{
        access_token: string;
        refresh_token: string;
        user: { role: RoleCode };
      }>('/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password, device_id: 'expo-mobile' },
        skipAuth: true
      });
      if (res.user.role !== 'PARENT' && res.user.role !== 'STUDENT') {
        setAuthError('Producer roles (Director/Administrator/Teacher) must use the Administrative Website.');
        return;
      }
      await saveTokens(res.access_token, res.refresh_token);
      setPassword('');
      await loadMe();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  }

  async function handleLogout() {
    try {
      await mobileApiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // clear local encrypted store regardless
    }
    await clearTokens();
    setMe(null);
    setHomeData(null);
    setConversations([]);
    setMessages([]);
    setFeeDetail(null);
    setPendingIntent(null);
  }

  async function handleSubmitAssignment(assignmentId: string) {
    const text = (assignmentDrafts[assignmentId] ?? '').trim();
    if (!text) {
      setScreenError('Please enter your assignment answer before submitting.');
      return;
    }
    setScreenError(null);
    try {
      await mobileApiRequest(`/assignments/${assignmentId}/submissions`, {
        method: 'POST',
        body: { submission_text: text }
      });
      setAssignmentDrafts((prev) => ({ ...prev, [assignmentId]: '' }));
      setScreenNotice('Assignment submitted cleanly to Teacher workflow.');
      await loadConsumerHome();
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Assignment submission failed.');
    }
  }

  async function handleAttendanceCorrection() {
    if (!corrRecordId || !corrReason.trim()) {
      setScreenError('Select a date record and provide a reason for correction.');
      return;
    }
    setScreenError(null);
    try {
      await mobileApiRequest('/attendance/corrections', {
        method: 'POST',
        body: {
          attendance_record_id: corrRecordId,
          requested_status: corrStatus,
          reason: corrReason.trim()
        }
      });
      setCorrReason('');
      setScreenNotice('Attendance correction request submitted for Teacher/Admin review.');
      await loadAttendanceDetails();
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Could not submit correction request.');
    }
  }

  async function handleRequestFamilyLink() {
    if (!linkStudentNumber.trim()) {
      setScreenError('Enter an official student number.');
      return;
    }
    setScreenError(null);
    try {
      await mobileApiRequest('/family-links', {
        method: 'POST',
        body: { student_number: linkStudentNumber.trim(), relationship: 'PARENT' }
      });
      setLinkStudentNumber('');
      setScreenNotice('Pending family-link verification request submitted.');
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Could not request family link.');
    }
  }

  async function handleStartSandboxFeeIntent(feeItemId: string) {
    setScreenError(null);
    try {
      const res = await mobileApiRequest<{
        provider_reference: string;
        amount: number;
        sandbox_test_webhook_signature: string;
      }>('/payments/intents', {
        method: 'POST',
        body: { fee_item_id: feeItemId, provider: 'sandbox_pay' }
      });
      setPendingIntent(res);
      setScreenNotice('Sandbox payment intent created. Confirm via signed webhook below.');
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Could not start sandbox payment.');
    }
  }

  async function handleConfirmSandboxWebhook() {
    if (!pendingIntent) return;
    setScreenError(null);
    try {
      await mobileApiRequest('/payments/webhooks/sandbox_pay', {
        method: 'POST',
        headers: { 'x-sandbox-signature': pendingIntent.sandbox_test_webhook_signature },
        body: { provider_reference: pendingIntent.provider_reference, outcome: 'SUCCESSFUL' }
      });
      setPendingIntent(null);
      setScreenNotice('Sandbox payment confirmed and official receipt issued.');
      await Promise.all([loadFeeDetails(), loadConsumerHome()]);
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Webhook confirmation failed.');
    }
  }

  async function handleCreateConversation() {
    if (!newConvSubject.trim()) {
      setScreenError('Enter a conversation subject.');
      return;
    }
    setScreenError(null);
    try {
      const created = await mobileApiRequest<{ id: string }>('/conversations', {
        method: 'POST',
        body: {
          type: newConvType,
          student_id: me?.user.role === 'PARENT' ? selectedChildId ?? undefined : undefined,
          subject: newConvSubject.trim()
        }
      });
      setNewConvSubject('');
      setActiveConvId(created.id);
      setScreenNotice('Approved school conversation created.');
      await loadChat();
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Could not start conversation.');
    }
  }

  async function handleSendMessage() {
    if (!activeConvId || !msgInput.trim()) return;
    setScreenError(null);
    try {
      await mobileApiRequest(`/conversations/${activeConvId}/messages`, {
        method: 'POST',
        body: {
          client_message_id: `mob-${Date.now()}`,
          body: msgInput.trim()
        }
      });
      setMsgInput('');
      await loadChat();
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Unable to send message.');
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || newPassword.length < 8) {
      setScreenError('Enter current password and a new password (min 8 chars).');
      return;
    }
    setScreenError(null);
    try {
      await mobileApiRequest('/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword }
      });
      setCurrentPassword('');
      setNewPassword('');
      setScreenNotice('Password updated and other device sessions revoked.');
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Password update failed.');
    }
  }

  async function handleOpenAttachment(fileId: string) {
    setScreenError(null);
    try {
      const signed = await mobileApiRequest<{ download_path: string }>(`/files/${fileId}/access-url`);
      const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/v1').replace(/\/v1$/, '');
      await Linking.openURL(`${apiBase}${signed.download_path}`);
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Unable to open secure attachment.');
    }
  }

  async function handleRevokeAllSessions() {
    setScreenError(null);
    try {
      await mobileApiRequest('/auth/revoke-all', { method: 'POST' });
      await handleLogout();
    } catch (err) {
      setScreenError(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    }
  }

  if (booting) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#14213d" />
        <Text style={styles.muted}>Verifying secure session...</Text>
      </SafeAreaView>
    );
  }

  if (!me) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.banner}>
          <Text style={styles.bannerText}>DEMONSTRATION DATA ONLY — Horizon Academy Exhibition</Text>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.title}>Smart School Mobile</Text>
            <Text style={styles.muted}>Parent &amp; Student Consumer Application</Text>
            {authError && <Text style={styles.errorText}>{authError}</Text>}

            <Text style={styles.label}>Email or Phone</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              placeholder="priya.kapoor@horizon.demo.invalid"
              value={identifier}
              onChangeText={setIdentifier}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder="Enter password from local presenter notes"
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleLogin()}>
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const navItems = resolveMobileNav(me.user.role);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          DEMO DATA ONLY &bull; {me.user.role} &bull; {me.active_academic_session?.name ?? ''}
        </Text>
      </View>

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{me.school?.display_name ?? 'Smart School'}</Text>
          <Text style={styles.muted}>{me.user.display_name}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => void handleLogout()}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navScroll}>
        {navItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.navPill, activeScreen === item.id && styles.navPillActive]}
            onPress={() => setActiveScreen(item.id)}
          >
            <Text style={[styles.navText, activeScreen === item.id && styles.navTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content}>
        {screenError && <Text style={styles.errorText}>{screenError}</Text>}
        {screenNotice && <Text style={styles.noticeText}>{screenNotice}</Text>}
        {loadingData && <ActivityIndicator size="small" color="#0f766e" />}

        {me.user.role === 'PARENT' && me.linked_children.length > 1 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Switch Linked Child</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {me.linked_children.map((ch) => (
                <TouchableOpacity
                  key={ch.student_id}
                  style={[
                    styles.navPill,
                    selectedChildId === ch.student_id && styles.navPillActive
                  ]}
                  onPress={() => setSelectedChildId(ch.student_id)}
                >
                  <Text
                    style={[
                      styles.navText,
                      selectedChildId === ch.student_id && styles.navTextActive
                    ]}
                  >
                    {ch.display_name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {activeScreen === 'MESSAGES' ? (
          <View style={{ gap: 12 }}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Start Approved Channel</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                {(me.user.role === 'PARENT'
                  ? (['support_request', 'parent_teacher', 'parent_admin', 'parent_director'] as ConversationType[])
                  : (['support_request', 'student_teacher'] as ConversationType[])
                ).map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.navPill, newConvType === t && styles.navPillActive]}
                    onPress={() => setNewConvType(t)}
                  >
                    <Text style={[styles.navText, newConvType === t && styles.navTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.input}
                placeholder="Conversation subject..."
                value={newConvSubject}
                onChangeText={setNewConvSubject}
              />
              <TouchableOpacity style={styles.accentBtn} onPress={() => void handleCreateConversation()}>
                <Text style={styles.primaryBtnText}>Create Channel</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Unified Chat ({wsConnected ? 'Live WebSocket' : 'Reconnecting'})
              </Text>
              {conversations.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.listRow, activeConvId === c.id && { backgroundColor: '#e6f4f1' }]}
                  onPress={() => setActiveConvId(c.id)}
                >
                  <Text style={styles.bold}>{c.subject}</Text>
                  <Text style={styles.muted}>{c.type} &bull; {c.state}</Text>
                </TouchableOpacity>
              ))}
              {messages.map((m) => (
                <View key={m.id} style={styles.msgBubble}>
                  <Text style={styles.bold}>{m.sender_name} ({m.sender_role})</Text>
                  <Text>{m.body}</Text>
                </View>
              ))}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput
                  style={[styles.input, { flex: 1, marginTop: 0 }]}
                  placeholder="Write a moderated message..."
                  value={msgInput}
                  onChangeText={setMsgInput}
                />
                <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSendMessage()}>
                  <Text style={styles.primaryBtnText}>Send</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : activeScreen === 'SETTINGS' ? (
          <View style={{ gap: 12 }}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Profile &amp; Privacy</Text>
              <Text>Name: {me.user.display_name}</Text>
              <Text>Email: {me.user.email}</Text>
              <Text>Role: {me.user.role}</Text>
              <Text style={[styles.muted, { marginTop: 8 }]}>
                Sensitive tokens are stored in encrypted Expo SecureStore and cleared on logout.
                Lock-screen notifications redact marks and fee amounts.
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Change Password</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder="Current password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
              />
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder="New password (min 8 chars)"
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleChangePassword()}>
                <Text style={styles.primaryBtnText}>Update Password</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.logoutBtnFull} onPress={() => void handleRevokeAllSessions()}>
                <Text style={styles.primaryBtnText}>Revoke All Sessions &amp; Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : activeScreen === 'CHILDREN' && me.user.role === 'PARENT' ? (
          <View style={{ gap: 12 }}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Linked Children</Text>
              {me.linked_children.map((ch) => (
                <View key={ch.student_id} style={styles.listRow}>
                  <Text style={styles.bold}>{ch.display_name}</Text>
                  <Text style={styles.muted}>{ch.student_number}</Text>
                </View>
              ))}
            </View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Request Additional Family Link</Text>
              <TextInput
                style={styles.input}
                placeholder="Official Student Number (e.g. STU-2026-003)"
                value={linkStudentNumber}
                onChangeText={setLinkStudentNumber}
              />
              <TouchableOpacity style={styles.accentBtn} onPress={() => void handleRequestFamilyLink()}>
                <Text style={styles.primaryBtnText}>Submit Verification Request</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {homeData?.student && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>{homeData.student.display_name}</Text>
                <Text style={styles.muted}>
                  {homeData.student.student_number} &bull; {homeData.student.class_name ?? 'Unallocated'} - Sec{' '}
                  {homeData.student.section_name ?? '—'}
                </Text>
                <Text style={styles.metaText}>
                  Updated: {new Date(homeData.last_refreshed_at).toLocaleTimeString()} (Authoritative Backend)
                </Text>
              </View>
            )}

            {(activeScreen === 'HOME' || activeScreen === 'ATTENDANCE') && homeData?.attendance_summary && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Attendance Summary</Text>
                <Text>
                  Present: {homeData.attendance_summary.PRESENT} / {homeData.attendance_summary.total_days} days
                </Text>
                <Text style={styles.muted}>
                  Absent: {homeData.attendance_summary.ABSENT} | Late: {homeData.attendance_summary.LATE}
                </Text>
              </View>
            )}

            {activeScreen === 'ATTENDANCE' && attRecords.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Request Attendance Correction</Text>
                <Text style={styles.muted}>Select date record:</Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginVertical: 4 }}>
                  {attRecords.slice(0, 5).map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.navPill, corrRecordId === r.id && styles.navPillActive]}
                      onPress={() => setCorrRecordId(r.id)}
                    >
                      <Text style={[styles.navText, corrRecordId === r.id && styles.navTextActive]}>
                        {String(r.date).slice(0, 10)} ({r.status})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.muted}>Requested status:</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginVertical: 4 }}>
                  {(['PRESENT', 'LATE', 'LEAVE'] as AttendanceStatus[]).map((st) => (
                    <TouchableOpacity
                      key={st}
                      style={[styles.navPill, corrStatus === st && styles.navPillActive]}
                      onPress={() => setCorrStatus(st)}
                    >
                      <Text style={[styles.navText, corrStatus === st && styles.navTextActive]}>{st}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Reason / explanation..."
                  value={corrReason}
                  onChangeText={setCorrReason}
                />
                <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleAttendanceCorrection()}>
                  <Text style={styles.primaryBtnText}>Submit Correction Request</Text>
                </TouchableOpacity>
              </View>
            )}

            {(activeScreen === 'HOME' || activeScreen === 'HOMEWORK') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Published Homework</Text>
                {(homeData?.due_homework ?? []).map((h) => (
                  <View key={h.id} style={styles.listRow}>
                    <Text style={styles.bold}>{h.title}</Text>
                    <Text style={styles.muted}>{h.subject_name}</Text>
                  </View>
                ))}
              </View>
            )}

            {(activeScreen === 'HOME' || activeScreen === 'ASSIGNMENTS') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Assignments</Text>
                {(homeData?.assignments ?? []).map((a) => (
                  <View key={a.id} style={styles.listRow}>
                    <Text style={styles.bold}>{a.title}</Text>
                    <Text style={styles.muted}>{a.subject_name} &bull; {a.submission_state}</Text>
                    {me.user.role === 'STUDENT' && activeScreen === 'ASSIGNMENTS' && a.submission_state === 'NOT_SUBMITTED' && (
                      <View style={{ marginTop: 6, gap: 6 }}>
                        <TextInput
                          style={styles.input}
                          placeholder="Write your assignment answer..."
                          value={assignmentDrafts[a.id] ?? ''}
                          onChangeText={(txt) => setAssignmentDrafts((p) => ({ ...p, [a.id]: txt }))}
                        />
                        <TouchableOpacity style={styles.accentBtn} onPress={() => void handleSubmitAssignment(a.id)}>
                          <Text style={styles.primaryBtnText}>Submit Assignment</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}

            {activeScreen === 'MATERIALS' && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Published Study Materials</Text>
                {materials.length === 0 ? (
                  <Text style={styles.muted}>No published materials yet.</Text>
                ) : (
                  materials.map((m) => (
                    <View key={m.id} style={styles.listRow}>
                      <Text style={styles.bold}>{m.title}</Text>
                      <Text style={styles.muted}>{m.subject_name} &bull; {m.teacher_name}</Text>
                      {m.description && <Text>{m.description}</Text>}
                      {m.file_id && (
                        <TouchableOpacity
                          style={[styles.accentBtn, { marginTop: 6 }]}
                          onPress={() => void handleOpenAttachment(m.file_id!)}
                        >
                          <Text style={styles.primaryBtnText}>Download Secure Attachment</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}

            {(activeScreen === 'HOME' || activeScreen === 'TIMETABLE' || activeScreen === 'CLASSES') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Published Timetable</Text>
                {(homeData?.timetable_preview ?? []).slice(0, 8).map((t, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text style={styles.bold}>Day {t.day_of_week} — {t.period_label}</Text>
                    <Text style={styles.muted}>{t.subject_name} ({t.room})</Text>
                  </View>
                ))}
              </View>
            )}

            {(activeScreen === 'HOME' || activeScreen === 'RESULTS') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Published Results</Text>
                {(homeData?.published_results ?? []).length === 0 ? (
                  <Text style={styles.muted}>No verified published results yet.</Text>
                ) : (
                  (homeData?.published_results ?? []).map((r) => (
                    <View key={r.id} style={styles.listRow}>
                      <Text style={styles.bold}>{r.examination_name}</Text>
                      <Text style={styles.muted}>{r.percentage}% (Grade {r.overall_grade})</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {me.user.role === 'PARENT' && activeScreen === 'HOME' && homeData?.fee_summary && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Fee Summary (Sandbox Mode)</Text>
                <Text>Paid: ₹{homeData.fee_summary.paid_total}</Text>
                <Text style={styles.errorText}>Due Balance: ₹{homeData.fee_summary.due_total}</Text>
              </View>
            )}

            {me.user.role === 'PARENT' && activeScreen === 'FEES' && feeDetail && (
              <View style={{ gap: 12 }}>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Fees &amp; Sandbox Payments</Text>
                  <Text style={styles.muted}>{feeDetail.sandbox_notice}</Text>
                  {pendingIntent && (
                    <View style={{ marginTop: 8, padding: 10, backgroundColor: '#e6f4f1', borderRadius: 8 }}>
                      <Text style={styles.bold}>
                        Pending Intent: {pendingIntent.provider_reference} (₹{pendingIntent.amount})
                      </Text>
                      <TouchableOpacity style={styles.accentBtn} onPress={() => void handleConfirmSandboxWebhook()}>
                        <Text style={styles.primaryBtnText}>Confirm Signed Sandbox Webhook</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {feeDetail.fee_items.map((fi) => {
                    const rem = Math.max(0, Number(fi.amount) - Number(fi.paid_amount) - Number(fi.concession_amount));
                    return (
                      <View key={fi.id} style={styles.listRow}>
                        <Text style={styles.bold}>{fi.category} — {fi.state}</Text>
                        <Text style={styles.muted}>₹{fi.amount} (Paid ₹{fi.paid_amount})</Text>
                        {rem > 0 && (
                          <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleStartSandboxFeeIntent(fi.id)}>
                            <Text style={styles.primaryBtnText}>Pay ₹{rem} (Sandbox)</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Receipts</Text>
                  {feeDetail.receipts.map((r) => (
                    <View key={r.id} style={styles.listRow}>
                      <Text style={styles.bold}>{r.receipt_number}</Text>
                      <Text style={styles.muted}>₹{r.amount}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {(activeScreen === 'HOME' || activeScreen === 'ANNOUNCEMENTS') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>School Notices</Text>
                {(homeData?.announcements ?? []).map((a) => (
                  <View key={a.id} style={styles.listRow}>
                    <Text style={styles.bold}>{a.title}</Text>
                    <Text style={styles.muted}>{a.category}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f4ef' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f6f4ef', gap: 10 },
  banner: { backgroundColor: '#1d2d44', paddingVertical: 6, paddingHorizontal: 12 },
  bannerText: { color: '#ffd166', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#dfd9cc' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#14213d' },
  logoutBtn: { backgroundColor: '#b91c1c', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  logoutBtnFull: { backgroundColor: '#b91c1c', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', marginTop: 8 },
  logoutText: { color: '#ffffff', fontWeight: '600', fontSize: 12 },
  navScroll: { maxHeight: 50, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#dfd9cc' },
  navPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#dfd9cc', marginRight: 8, marginBottom: 4, backgroundColor: '#f6f4ef' },
  navPillActive: { backgroundColor: '#14213d', borderColor: '#14213d' },
  navText: { fontSize: 12.5, color: '#162133', fontWeight: '600' },
  navTextActive: { color: '#ffffff' },
  content: { padding: 14, gap: 12 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#dfd9cc', gap: 6 },
  title: { fontSize: 22, fontWeight: '700', color: '#14213d' },
  sectionTitle: { fontSize: 15.5, fontWeight: '700', color: '#14213d', marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '600', color: '#546175', marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#dfd9cc', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#ffffff', marginTop: 4 },
  primaryBtn: { backgroundColor: '#14213d', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', marginTop: 10 },
  accentBtn: { backgroundColor: '#0f766e', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', marginTop: 8 },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  muted: { color: '#546175', fontSize: 12.5 },
  metaText: { color: '#0f766e', fontSize: 11.5, marginTop: 2 },
  bold: { fontWeight: '700', color: '#162133' },
  errorText: { color: '#b91c1c', fontSize: 12.5, fontWeight: '600' },
  noticeText: { color: '#0f766e', fontSize: 12.5, fontWeight: '600', backgroundColor: '#e6f4f1', padding: 8, borderRadius: 8 },
  listRow: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f0ede5' },
  msgBubble: { padding: 10, borderRadius: 8, backgroundColor: '#f0ede5', marginTop: 6 }
});
