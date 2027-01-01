'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  Crown,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  User,
  Users
} from 'lucide-react';
import { ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

const FICTIONAL_IDENTIFIERS = [
  { role: 'Director', email: 'director@horizon.demo.invalid', icon: <Crown size={14} /> },
  { role: 'Administrator', email: 'admin@horizon.demo.invalid', icon: <KeyRound size={14} /> },
  { role: 'Teacher', email: 'ananya.sharma@horizon.demo.invalid', icon: <BookOpen size={14} /> },
  { role: 'Parent', email: 'priya.kapoor@horizon.demo.invalid', icon: <Users size={14} /> },
  { role: 'Student', email: 'aarav.kapoor@horizon.demo.invalid', icon: <GraduationCap size={14} /> }
];

export default function LoginPage() {
  const { login, wakingUp } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const me = await login(identifier.trim(), password);
      if (me.user.role === 'DIRECTOR' || me.user.role === 'ADMINISTRATOR') {
        router.push('/admin/dashboard');
      } else if (me.user.role === 'TEACHER') {
        router.push('/teacher/dashboard');
      } else if (me.user.role === 'PARENT') {
        router.push('/parent/home');
      } else {
        router.push('/student/home');
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to sign in. Verify your credentials and backend connection.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-split">
      {/* Left Matte Obsidian Branding Panel */}
      <section className="login-left">
        <div className="login-left-top">The Alupi Vidyapeeth Academy</div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '32px 0' }}>
          <img
            src="/ava-logo.png"
            alt="The Alupi Vidyapeeth Academy Crest"
            width={220}
            height={220}
            className="login-crest-glow"
            style={{ objectFit: 'contain' }}
          />
          <h1
            style={{
              fontSize: 30,
              fontWeight: 800,
              margin: '20px 0 8px',
              color: '#ffffff',
              letterSpacing: '-0.02em'
            }}
          >
            The Alupi Vidyapeeth Academy
          </h1>
          <p style={{ fontSize: 15, color: '#cbd5e1', maxWidth: 360, margin: 0, lineHeight: 1.55 }}>
            Empowering Education Through Smart Digital Management
          </p>
        </div>

        <div style={{ fontSize: 12, color: '#64748b' }}>New Area, Rafiganj &bull; ESTD 2018</div>
      </section>

      {/* Right Pure White Sign-In Form */}
      <section className="login-right">
        <div className="login-form-box">
          <span
            className="badge badge-info"
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              padding: '4px 10px',
              marginBottom: 12
            }}
          >
            PORTAL SIGN IN
          </span>
          <h2 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 6px', color: '#0f172a', letterSpacing: '-0.025em' }}>
            Sign In to Portal
          </h2>
          <p style={{ fontSize: 13.5, color: '#64748b', margin: '0 0 22px' }}>
            Public self-registration is disabled. Enter your credentials to access your account.
          </p>

          {wakingUp && (
            <div className="alert alert-warning" style={{ marginBottom: 14 }}>
              Waking up the demonstration backend service... Please wait a moment.
            </div>
          )}

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 14 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="identifier">Email or Phone</label>
              <div className="login-input-wrap">
                <User size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, pointerEvents: 'none' }} />
                <input
                  id="identifier"
                  type="text"
                  required
                  placeholder="Enter email or phone identifier"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="password">Password</label>
                <span style={{ fontSize: 11.5, color: '#64748b' }}>Managed by school admin</span>
              </div>
              <div className="login-input-wrap">
                <Lock size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, pointerEvents: 'none' }} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter account password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#94a3b8',
                    display: 'inline-flex',
                    padding: 4
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '11px 16px', fontSize: 14, marginTop: 4 }}
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: 14, fontSize: 13 }}>
            <Link
              href="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--primary)', fontWeight: 600 }}
            >
              <ArrowLeft size={14} /> Back to Home
            </Link>
          </div>

          <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid #e6e8f0' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>Quick Demo Roles</div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Click a role to fill its fictional email:
            </div>
            <div className="login-role-grid">
              {FICTIONAL_IDENTIFIERS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className={`login-role-chip ${identifier === acc.email ? 'active' : ''}`}
                  onClick={() => setIdentifier(acc.email)}
                >
                  {acc.icon}
                  <span>{acc.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
