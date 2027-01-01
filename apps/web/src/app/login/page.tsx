'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

const FICTIONAL_IDENTIFIERS = [
  { role: 'Director', email: 'director@horizon.demo.invalid', note: 'Institution-wide monitoring & approvals' },
  { role: 'Administrator', email: 'admin@horizon.demo.invalid', note: 'Principal, Accountant & DEO operations' },
  { role: 'Teacher', email: 'ananya.sharma@horizon.demo.invalid', note: 'Class 6-A & Mathematics workflows' },
  { role: 'Parent', email: 'priya.kapoor@horizon.demo.invalid', note: 'Linked to Aarav & Diya Kapoor' },
  { role: 'Student', email: 'aarav.kapoor@horizon.demo.invalid', note: 'Class 6-A personal academic portal' }
];

export default function LoginPage() {
  const { login, wakingUp } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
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
    <main style={{ maxWidth: 880, margin: '42px auto', padding: '0 20px' }}>
      <div className="grid-2">
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <img
              src="/ava-logo.png"
              alt="The Alupi Vidyapeeth Academy Logo"
              width={48}
              height={48}
              style={{ objectFit: 'contain', flexShrink: 0 }}
            />
            <div>
              <h2 style={{ margin: 0, color: 'var(--navy)', fontSize: 18 }}>
                The Alupi Vidyapeeth Academy
              </h2>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                New Area, Rafiganj &bull; Account Sign In
              </div>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 0 }}>
            Public self-registration is disabled. Sign in with an individual provisioned school
            account.
          </p>

          {wakingUp && (
            <div className="alert alert-warning" style={{ marginBottom: 12 }}>
              Waking up the demonstration backend service... Please wait a moment.
            </div>
          )}

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="identifier">Email or Phone Identifier</label>
              <input
                id="identifier"
                type="text"
                required
                placeholder="e.g. director@horizon.demo.invalid"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                placeholder="Enter password from local presenter notes"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: 14, fontSize: 12.5 }}>
            <Link href="/" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              &larr; Back to Exhibition Overview
            </Link>
          </div>
        </section>

        <section className="card">
          <h3>Exhibition Demo Accounts</h3>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 0 }}>
            Click a role below to fill its fictional account email. Per security policy, passwords
            are stored only in your local environment / <code>PRESENTER_NOTES.local.md</code> and
            never embedded in public client code.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {FICTIONAL_IDENTIFIERS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn"
                style={{ justifyContent: 'space-between', textAlign: 'left', padding: '10px 12px' }}
                onClick={() => setIdentifier(acc.email)}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{acc.role}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{acc.note}</div>
                </div>
                <span className="badge">{acc.email}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
