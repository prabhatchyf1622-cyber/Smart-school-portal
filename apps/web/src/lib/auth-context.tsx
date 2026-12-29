'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { RoleCode } from '@smart-school/contracts';
import {
  apiRequest,
  clearStoredTokens,
  getStoredTokens,
  setStoredTokens,
  subscribeWakeupState
} from './api-client';

export interface MeUser {
  id: string;
  school_id: string;
  email: string;
  display_name: string;
  role: RoleCode;
  staff_id: string | null;
  student_id: string | null;
  guardian_id: string | null;
  permissions: string[];
}

export interface LinkedChild {
  link_id: string;
  relationship: string;
  state: string;
  student_id: string;
  student_number: string;
  display_name: string;
}

export interface MePayload {
  user: MeUser;
  school: {
    display_name: string;
    tagline?: string;
    is_demo?: boolean;
    school_code?: string;
  } | null;
  active_academic_session: {
    id: string;
    name: string;
    starts_on: string;
    ends_on: string;
    state: string;
  } | null;
  teacher_assignments: Array<{
    id: string;
    assignment_type: string;
    section_id: string;
    section_name: string;
    class_id: string;
    class_name: string;
    subject_id: string | null;
    subject_name: string | null;
  }>;
  linked_children: LinkedChild[];
}

interface AuthContextValue {
  me: MePayload | null;
  loading: boolean;
  wakingUp: boolean;
  selectedChildId: string | null;
  setSelectedChildId: (id: string) => void;
  login: (identifier: string, password: string) => Promise<MePayload>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [wakingUp, setWakingUp] = useState(false);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  useEffect(() => subscribeWakeupState(setWakingUp), []);

  const refreshMe = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens.access) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<MePayload>('/me');
      setMe(data);
      if (data.linked_children.length > 0) {
        setSelectedChildId((prev) =>
          prev && data.linked_children.some((c) => c.student_id === prev)
            ? prev
            : data.linked_children[0]!.student_id
        );
      }
    } catch {
      clearStoredTokens();
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (identifier: string, password: string): Promise<MePayload> => {
    const res = await apiRequest<{
      access_token: string;
      refresh_token: string;
    }>('/auth/login', {
      method: 'POST',
      body: { identifier, password, device_id: 'nextjs-web' },
      skipAuth: true
    });
    setStoredTokens(res.access_token, res.refresh_token);
    const data = await apiRequest<MePayload>('/me');
    setMe(data);
    if (data.linked_children.length > 0) {
      setSelectedChildId(data.linked_children[0]!.student_id);
    }
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless of network response
    }
    clearStoredTokens();
    setMe(null);
    setSelectedChildId(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        me,
        loading,
        wakingUp,
        selectedChildId,
        setSelectedChildId,
        login,
        logout,
        refreshMe
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
