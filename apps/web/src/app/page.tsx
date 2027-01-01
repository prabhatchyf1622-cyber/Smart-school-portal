'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, MessageSquare, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export default function LandingPage() {
  const { me } = useAuth();

  const dashboardHref =
    me?.user.role === 'DIRECTOR' || me?.user.role === 'ADMINISTRATOR'
      ? '/admin/dashboard'
      : me?.user.role === 'TEACHER'
        ? '/teacher/dashboard'
        : me?.user.role === 'PARENT'
          ? '/parent/home'
          : me?.user.role === 'STUDENT'
            ? '/student/home'
            : '/login';

  return (
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '42px 20px 64px' }}>
      <div className="card" style={{ padding: 32, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', marginBottom: 12 }}>
          <img
            src="/ava-logo.png"
            alt="The Alupi Vidyapeeth Academy Logo"
            width={72}
            height={72}
            style={{ objectFit: 'contain', flexShrink: 0 }}
          />
          <div>
            <span className="badge badge-info">New Area, Rafiganj &bull; ESTD 2018</span>
            <h1 style={{ fontSize: 30, margin: '8px 0 4px', color: 'var(--navy)' }}>
              The Alupi Vidyapeeth Academy
            </h1>
          </div>
        </div>
        <p style={{ fontSize: 15.5, color: 'var(--ink-muted)', maxWidth: 760 }}>
          Integrated Smart School Administrative System combining a Producer Administrative Website
          (Director, Administrator, and Teacher workspaces) and a Consumer Parent–Student Experience
          powered by one shared backend, database, and unified real-time communication server.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 20 }}>
          <Link href={me ? dashboardHref : '/login'} className="btn btn-primary">
            {me ? `Continue to ${me.user.role} Workspace` : 'Sign In to System'}
          </Link>
          <Link href="/login" className="btn">
            Switch Role / Account Login
          </Link>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Users size={20} color="#14213d" />
            <h3 style={{ margin: 0 }}>Product 1: Producer Administrative Website</h3>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
            Operational workspaces with server-side RBAC, transaction integrity, and append-only audit
            history for:
          </p>
          <ul style={{ fontSize: 13.5, paddingLeft: 18, margin: '8px 0 0' }}>
            <li>
              <strong>Director:</strong> Institution-wide A–I dashboard, per-section Attendance Donut
              Charts, financial oversight, approvals above threshold, user &amp; backup governance.
            </li>
            <li>
              <strong>Administrator:</strong> Combined Principal, Accountant, and DEO daily workflows
              (Admissions conversion, Classes/Sections, Centralized Timetable, Exams, Fees, Notices).
            </li>
            <li>
              <strong>Teachers:</strong> Class/section/subject-scoped attendance, Digital Class
              Register, Homework, Teacher Assignments (grading &amp; feedback), Study Materials, and Marks.
            </li>
          </ul>
        </section>

        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Smartphone size={20} color="#0f766e" />
            <h3 style={{ margin: 0 }}>Product 2: Consumer Parent–Student Experience</h3>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
            Relationship-scoped consumer views consuming authoritative backend records without creating
            competing data stores (available in both the Expo React Native Mobile App and Consumer Web
            surface):
          </p>
          <ul style={{ fontSize: 13.5, paddingLeft: 18, margin: '8px 0 0' }}>
            <li>
              <strong>Parents:</strong> Verified multi-child switcher, attendance &amp; correction
              requests, published results, fee obligations, sandbox payment checkout &amp; receipts.
            </li>
            <li>
              <strong>Students:</strong> Personal timetable, due homework, assignment submission,
              study materials, published schedules &amp; verified results.
            </li>
          </ul>
        </section>
      </div>

      <div className="grid-3">
        <div className="card">
          <ShieldCheck size={20} color="#0f766e" />
          <h3 style={{ marginTop: 8 }}>Authoritative Security</h3>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>
            Every permission, student/family isolation boundary, unpublished-result check, and
            approval threshold is enforced in PostgreSQL &amp; NestJS on the backend.
          </p>
        </div>
        <div className="card">
          <MessageSquare size={20} color="#14213d" />
          <h3 style={{ marginTop: 8 }}>Unified Chat &amp; Signaling</h3>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>
            Authenticated WebSocket chat with read receipts, automated term moderation, child-safety
            routing, and WebRTC call-signaling sessions (recording disabled by default).
          </p>
        </div>
        <div className="card">
          <BookOpen size={20} color="#b45309" />
          <h3 style={{ marginTop: 8 }}>Sandbox Adapter Transparency</h3>
          <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>
            Payment checkout, SMS, Email, and Video integrations run through clearly labelled sandbox
            adapters for exhibition safety and can be reset via protected demo reset.
          </p>
        </div>
      </div>
    </main>
  );
}
