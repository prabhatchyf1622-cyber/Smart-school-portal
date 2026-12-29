import { CallType, ConversationType, MessageState } from './enums';

export const WS_EVENT_NAMES = {
  CONVERSATION_CREATED: 'conversation.created',
  MESSAGE_CREATED: 'message.created',
  MESSAGE_DELIVERED: 'message.delivered',
  MESSAGE_READ: 'message.read',
  MESSAGE_UPDATED: 'message.updated',
  CALL_INVITED: 'call.invited',
  CALL_JOINED: 'call.joined',
  CALL_ENDED: 'call.ended',
  CALL_OFFER: 'call.offer',
  CALL_ANSWER: 'call.answer',
  CALL_ICE_CANDIDATE: 'call.ice_candidate',
  CALL_DECLINED: 'call.declined',
  NOTIFICATION_CREATED: 'notification.created',
  TIMETABLE_UPDATED: 'timetable.updated',
  CONNECTION_READY: 'connection.ready',
  ERROR: 'ws.error'
} as const;

export type WsEventName = (typeof WS_EVENT_NAMES)[keyof typeof WS_EVENT_NAMES];

export interface WsEnvelope<T = unknown> {
  event: string;
  payload: T;
  timestamp: string;
  correlation_id?: string;
}

export interface ConversationCreatedPayload {
  conversation_id: string;
  type: ConversationType;
  participants: Array<{ user_id: string; participant_role: string; display_name: string }>;
  source_ref?: { record_type: string; record_id: string } | null;
}

export interface MessageCreatedPayload {
  message_id: string;
  conversation_id: string;
  sender: { user_id: string; display_name: string; role: string };
  body_ref: string;
  body: string;
  client_message_id: string;
  sent_at: string;
  state: MessageState;
}

export interface MessageDeliveredPayload {
  message_id: string;
  conversation_id: string;
  recipient: string;
  delivered_at: string;
}

export interface MessageReadPayload {
  message_id: string;
  conversation_id: string;
  reader: string;
  read_at: string;
}

export interface MessageUpdatedPayload {
  message_id: string;
  conversation_id: string;
  state: MessageState;
  version: number;
  body?: string;
}

export interface CallInvitedPayload {
  call_id: string;
  conversation_id: string;
  call_type: CallType;
  initiated_by: string;
  expires_at: string;
}

export interface CallJoinedPayload {
  call_id: string;
  conversation_id: string;
  participant: string;
  joined_at: string;
}

export interface CallEndedPayload {
  call_id: string;
  conversation_id: string;
  ended_by: string;
  ended_at: string;
  reason: string;
}
