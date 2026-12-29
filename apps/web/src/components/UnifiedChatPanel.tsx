'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Send, ShieldAlert, Video } from 'lucide-react';
import { ConversationType, WsEnvelope } from '@smart-school/contracts';
import { ApiClientError, apiRequest, getStoredTokens, getWsUrl } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { EmptyState, ErrorState, LoadingState } from './DataState';

interface ConversationItem {
  id: string;
  type: ConversationType;
  subject: string;
  state: string;
  student_name?: string | null;
  last_message_preview?: string | null;
  participants: Array<{ user_id: string; participant_role: string; display_name: string }>;
}

interface MessageItem {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  state: string;
  version: number;
  sent_at: string;
}

interface CallItem {
  id: string;
  type: 'AUDIO' | 'VIDEO';
  state: string;
  recording_enabled: boolean;
}

export function UnifiedChatPanel() {
  const { me } = useAuth();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [calls, setCalls] = useState<CallItem[]>([]);
  const [wsStatus, setWsStatus] = useState<'connected' | 'reconnecting' | 'disconnected'>('disconnected');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [msgText, setMsgText] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgBody, setEditingMsgBody] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newType, setNewType] = useState<ConversationType>('support_request');
  const [newStudentId, setNewStudentId] = useState('');
  const [newTargetUserId, setNewTargetUserId] = useState('');
  const [newInitMsg, setNewInitMsg] = useState('');
  const [moderationReports, setModerationReports] = useState<
    Array<{ id: string; conversation_id: string; reason: string; state: string; reporter_name: string }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const list = await apiRequest<ConversationItem[]>('/conversations');
      setConversations(list);
      if (!activeId && list[0]) {
        setActiveId(list[0].id);
      }
      if (me?.user.role === 'DIRECTOR' || me?.user.role === 'ADMINISTRATOR') {
        const reps = await apiRequest<typeof moderationReports>('/moderation/reports');
        setModerationReports(reps);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load conversations.');
    } finally {
      setLoading(false);
    }
  }, [activeId, me?.user.role]);

  const loadThread = useCallback(async (convId: string) => {
    try {
      const res = await apiRequest<{ messages: MessageItem[]; calls: CallItem[] }>(
        `/conversations/${convId}/messages`
      );
      setMessages(res.messages);
      setCalls(res.calls);
      const lastIncoming = [...res.messages].reverse().find((m) => m.sender_id !== me?.user.id);
      if (lastIncoming) {
        apiRequest(`/conversations/${convId}/messages/${lastIncoming.id}/receipt`, {
          method: 'POST',
          body: { status: 'read' }
        }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load messages.');
    }
  }, [me?.user.id]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeId) {
      void loadThread(activeId);
    }
  }, [activeId, loadThread]);

  // Real-time WebSocket connection with automatic reconnect backoff
  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      const tokens = getStoredTokens();
      if (!tokens.access || cancelled) return;
      const ws = new WebSocket(getWsUrl(tokens.access));
      wsRef.current = ws;

      ws.onopen = () => {
        if (!cancelled) setWsStatus('connected');
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as WsEnvelope<{
            conversation_id?: string;
            message_id?: string;
            body?: string;
            state?: string;
          }>;
          if (
            msg.event === 'message.created' ||
            msg.event === 'message.updated' ||
            msg.event === 'message.read' ||
            msg.event === 'call.invited' ||
            msg.event === 'call.joined' ||
            msg.event === 'call.ended'
          ) {
            if (msg.payload?.conversation_id && msg.payload.conversation_id === activeId) {
              void loadThread(activeId);
            }
            void loadConversations();
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setWsStatus('reconnecting');
        retryTimer = setTimeout(connect, 2500);
      };
    }

    connect();
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [me, activeId, loadThread, loadConversations]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !msgText.trim()) return;
    setError(null);
    try {
      await apiRequest(`/conversations/${activeId}/messages`, {
        method: 'POST',
        body: {
          client_message_id: `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          body: msgText.trim()
        }
      });
      setMsgText('');
      await loadThread(activeId);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send message.');
    }
  }

  async function handleCreateConversation(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await apiRequest<{ id: string }>('/conversations', {
        method: 'POST',
        body: {
          type: newType,
          subject: newSubject.trim(),
          student_id: newStudentId || undefined,
          target_user_id: newTargetUserId.trim() || undefined,
          initial_message: newInitMsg.trim() || undefined
        }
      });
      setNewSubject('');
      setNewTargetUserId('');
      setNewInitMsg('');
      await loadConversations();
      setActiveId(created.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create conversation.');
    }
  }

  async function handleStartCall(callType: 'AUDIO' | 'VIDEO') {
    if (!activeId) return;
    setError(null);
    try {
      await apiRequest(`/conversations/${activeId}/calls`, {
        method: 'POST',
        body: { call_type: callType }
      });
      await loadThread(activeId);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to start call session.');
    }
  }

  async function handleJoinCall(callId: string) {
    await apiRequest(`/calls/${callId}/join`, { method: 'POST' });
    if (activeId) await loadThread(activeId);
  }

  async function handleEndCall(callId: string) {
    await apiRequest(`/calls/${callId}/end`, { method: 'POST', body: { reason: 'completed' } });
    if (activeId) await loadThread(activeId);
  }

  async function handleReport(msgId?: string) {
    if (!activeId) return;
    await apiRequest(`/conversations/${activeId}/report`, {
      method: 'POST',
      body: {
        message_id: msgId,
        reason: 'Reported for school safety & moderation review'
      }
    });
    await loadConversations();
  }

  async function handleSaveEditMessage(msgId: string) {
    if (!activeId || !editingMsgBody.trim()) return;
    setError(null);
    try {
      await apiRequest(`/conversations/${activeId}/messages/${msgId}`, {
        method: 'PATCH',
        body: { body: editingMsgBody.trim() }
      });
      setEditingMsgId(null);
      setEditingMsgBody('');
      await loadThread(activeId);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to edit message.');
    }
  }

  async function handleRetractMessage(msgId: string) {
    if (!activeId) return;
    setError(null);
    try {
      await apiRequest(`/conversations/${activeId}/messages/${msgId}`, {
        method: 'PATCH',
        body: { retract: true }
      });
      await loadThread(activeId);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to retract message.');
    }
  }

  async function handleModerateConversation(
    convId: string,
    action: 'MUTE_PARTICIPANT' | 'BLOCK_PARTICIPANT' | 'CLOSE_CONVERSATION' | 'RESOLVE_REPORT',
    opts?: { target_user_id?: string; report_id?: string }
  ) {
    setError(null);
    try {
      await apiRequest(`/conversations/${convId}/moderate`, {
        method: 'POST',
        body: {
          action,
          target_user_id: opts?.target_user_id,
          report_id: opts?.report_id,
          resolution_note: `${action} logged by school moderator`
        }
      });
      await loadConversations();
      if (activeId === convId) await loadThread(convId);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Moderation action failed.');
    }
  }

  async function handleResolveReport(reportId: string, convId: string) {
    await handleModerateConversation(convId, 'RESOLVE_REPORT', { report_id: reportId });
  }

  if (loading) return <LoadingState label="Connecting to unified communication server..." />;

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span>
          <strong>Unified Text Chat &amp; WebRTC Call-Signaling Server</strong> &bull; Recording disabled
          by default &bull; Personal phone/email hidden from chat payloads
        </span>
        <span className={`badge ${wsStatus === 'connected' ? 'badge-success' : 'badge-warning'}`}>
          WebSocket: {wsStatus}
        </span>
      </div>

      {error && <ErrorState message={error} onRetry={loadConversations} />}

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(260px, 340px) 1fr' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section className="card">
            <h3>Conversations ({conversations.length})</h3>
            {conversations.length === 0 ? (
              <EmptyState title="No conversations yet" detail="Start an approved school conversation below." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="btn"
                    style={{
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      background: c.id === activeId ? 'var(--accent-soft)' : 'var(--surface)',
                      borderColor: c.id === activeId ? 'var(--accent)' : 'var(--border)'
                    }}
                    onClick={() => setActiveId(c.id)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{c.subject}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {c.type} {c.student_name ? `• ${c.student_name}` : ''}
                      </div>
                    </div>
                    <span className="badge">{c.state}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h3>Start Approved Channel</h3>
            <form onSubmit={handleCreateConversation} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="field">
                <label>Channel Type</label>
                <select value={newType} onChange={(e) => setNewType(e.target.value as ConversationType)}>
                  <option value="support_request">Support Request (Admin)</option>
                  {me?.user.role === 'PARENT' && (
                    <>
                      <option value="parent_teacher">Parent – Assigned Teacher</option>
                      <option value="parent_admin">Parent – Administrator</option>
                      <option value="parent_director">Parent – Director Escalation</option>
                    </>
                  )}
                  {me?.user.role === 'STUDENT' && (
                    <option value="student_teacher">Student – Assigned Teacher (Moderated)</option>
                  )}
                  {(me?.user.role === 'DIRECTOR' || me?.user.role === 'ADMINISTRATOR' || me?.user.role === 'TEACHER') && (
                    <option value="group_notice">Moderated Group Notice</option>
                  )}
                </select>
              </div>
              {(me?.user.role === 'DIRECTOR' || me?.user.role === 'ADMINISTRATOR' || me?.user.role === 'TEACHER') && (
                <div className="field">
                  <label>Target Recipient User ID (optional)</label>
                  <input
                    value={newTargetUserId}
                    onChange={(e) => setNewTargetUserId(e.target.value)}
                    placeholder="Optional recipient UUID"
                  />
                </div>
              )}
              {me?.user.role === 'PARENT' && me.linked_children.length > 0 && (
                <div className="field">
                  <label>Student Context</label>
                  <select value={newStudentId} onChange={(e) => setNewStudentId(e.target.value)}>
                    <option value="">Select linked child...</option>
                    {me.linked_children.map((ch) => (
                      <option key={ch.student_id} value={ch.student_id}>
                        {ch.display_name} ({ch.student_number})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label>Subject</label>
                <input
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g. Homework question or fee inquiry"
                />
              </div>
              <div className="field">
                <label>Initial Message</label>
                <textarea
                  rows={2}
                  value={newInitMsg}
                  onChange={(e) => setNewInitMsg(e.target.value)}
                  placeholder="Optional opening message..."
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Create Conversation
              </button>
            </form>
          </section>
        </div>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!activeConv ? (
            <EmptyState title="Select a conversation" detail="Choose a thread from the left to message or initiate call signaling." />
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{activeConv.subject}</h3>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    Participants:{' '}
                    {activeConv.participants.map((p) => `${p.display_name} (${p.participant_role})`).join(', ')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn" onClick={() => void handleStartCall('AUDIO')}>
                    <Phone size={14} /> Audio Signal
                  </button>
                  <button type="button" className="btn btn-accent" onClick={() => void handleStartCall('VIDEO')}>
                    <Video size={14} /> Video Signal (Sandbox)
                  </button>
                  <button type="button" className="btn" onClick={() => void handleReport()}>
                    <ShieldAlert size={14} /> Report
                  </button>
                  {(me?.user.role === 'DIRECTOR' || me?.user.role === 'ADMINISTRATOR') && activeConv.state !== 'CLOSED' && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => void handleModerateConversation(activeConv.id, 'CLOSE_CONVERSATION')}
                    >
                      Close Thread
                    </button>
                  )}
                </div>
              </div>
              {(me?.user.role === 'DIRECTOR' || me?.user.role === 'ADMINISTRATOR') && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11.5 }}>
                  {activeConv.participants
                    .filter((p) => p.user_id !== me.user.id)
                    .map((p) => (
                      <div key={p.user_id} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <span className="badge">{p.display_name}</span>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '2px 6px', fontSize: 11 }}
                          onClick={() =>
                            void handleModerateConversation(activeConv.id, 'MUTE_PARTICIPANT', {
                              target_user_id: p.user_id
                            })
                          }
                        >
                          Mute
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          style={{ padding: '2px 6px', fontSize: 11 }}
                          onClick={() =>
                            void handleModerateConversation(activeConv.id, 'BLOCK_PARTICIPANT', {
                              target_user_id: p.user_id
                            })
                          }
                        >
                          Block
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {calls.length > 0 && (
                <div className="alert alert-warning" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong>Call Signaling Sessions (Sandbox WebRTC • Recording Disabled):</strong>
                  {calls.slice(0, 3).map((call) => (
                    <div key={call.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span>
                        {call.type} Call &bull; Status: <strong>{call.state}</strong>
                      </span>
                      {call.state !== 'ENDED' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn" onClick={() => void handleJoinCall(call.id)}>
                            Join
                          </button>
                          <button type="button" className="btn btn-danger" onClick={() => void handleEndCall(call.id)}>
                            <PhoneOff size={13} /> End
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 380, overflowY: 'auto', padding: 4 }}>
                {messages.map((m) => {
                  const mine = m.sender_id === me?.user.id;
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: mine ? 'flex-end' : 'flex-start',
                        maxWidth: '78%',
                        background: mine ? '#e6f4f1' : 'var(--surface-muted)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: '8px 12px'
                      }}
                    >
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--navy)' }}>
                        {m.sender_name} ({m.sender_role}) &bull;{' '}
                        <span style={{ fontWeight: 400 }}>{m.state}{m.version > 1 ? ` • v${m.version}` : ''}</span>
                      </div>
                      {editingMsgId === m.id ? (
                        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                          <input
                            value={editingMsgBody}
                            onChange={(e) => setEditingMsgBody(e.target.value)}
                            style={{ flex: 1, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)' }}
                          />
                          <button type="button" className="btn btn-accent" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => void handleSaveEditMessage(m.id)}>
                            Save
                          </button>
                          <button type="button" className="btn" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setEditingMsgId(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: 13.5, marginTop: 4 }}>{m.body}</div>
                      )}
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <span>{new Date(m.sent_at).toLocaleString()}</span>
                        <span style={{ display: 'flex', gap: 6 }}>
                          {mine && m.state !== 'retracted' && editingMsgId !== m.id && (
                            <>
                              <button
                                type="button"
                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--accent)', fontSize: 11 }}
                                onClick={() => {
                                  setEditingMsgId(m.id);
                                  setEditingMsgBody(m.body);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--danger)', fontSize: 11 }}
                                onClick={() => void handleRetractMessage(m.id)}
                              >
                                Retract
                              </button>
                            </>
                          )}
                          {!mine && (
                            <button
                              type="button"
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--ink-muted)', fontSize: 11 }}
                              onClick={() => void handleReport(m.id)}
                            >
                              Report
                            </button>
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                <input
                  style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border)' }}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Write a moderated school message..."
                />
                <button type="submit" className="btn btn-primary">
                  <Send size={14} /> Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {moderationReports.length > 0 && (
        <section className="card">
          <h3>Moderation Queue ({moderationReports.length})</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reporter</th>
                  <th>Reason</th>
                  <th>State</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {moderationReports.map((rep) => (
                  <tr key={rep.id}>
                    <td>{rep.reporter_name}</td>
                    <td>{rep.reason}</td>
                    <td>
                      <span className={`badge ${rep.state === 'OPEN' ? 'badge-danger' : 'badge-success'}`}>
                        {rep.state}
                      </span>
                    </td>
                    <td>
                      {rep.state === 'OPEN' && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => void handleResolveReport(rep.id, rep.conversation_id)}
                        >
                          Resolve &amp; Audit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
