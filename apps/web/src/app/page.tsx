'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  MapPin,
  Megaphone,
  Smartphone,
  Users
} from 'lucide-react';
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
    <div className="lp-wrap">
      {/* Sticky Top Navbar */}
      <header className="lp-nav">
        <div className="lp-nav-inner">
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/ava-logo.png"
              alt="The Alupi Vidyapeeth Academy Logo"
              width={36}
              height={36}
              style={{ objectFit: 'contain' }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', letterSpacing: '-0.01em' }}>
                THE ALUPI VIDYAPEETH ACADEMY
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>New Area, Rafiganj</div>
            </div>
          </Link>

          <nav className="lp-links">
            <a href="#overview">Overview</a>
            <a href="#portals">Portals</a>
            <a href="#features">Features</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge" style={{ padding: '6px 12px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              Live Cloud System &bull; 2026-27
            </span>
            <Link href={me ? dashboardHref : '/login'} className="btn btn-primary">
              {me ? 'Open Portal' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="overview" className="lp-hero-bg">
        <div className="lp-hero">
          <div>
            <span
              className="badge badge-info"
              style={{ padding: '5px 12px', fontSize: 12, border: '1px solid #ddd2ff' }}
            >
              New Area, Rafiganj &bull; ESTD 2018
            </span>
            <h1
              style={{
                fontSize: 42,
                lineHeight: 1.12,
                margin: '16px 0 10px',
                color: '#0f172a',
                letterSpacing: '-0.03em'
              }}
            >
              The Alupi Vidyapeeth Academy
            </h1>
            <div style={{ fontSize: 19, fontWeight: 600, color: '#334155', marginBottom: 14 }}>
              Unified Smart School Digital Portal
            </div>
            <p style={{ fontSize: 15, color: '#475569', maxWidth: 520, margin: '0 0 24px', lineHeight: 1.6 }}>
              An integrated smart school administrative system combining a powerful Producer
              Administrative Workspace with a seamless Consumer Parent &amp; Student Experience
              powered by a single unified real-time database.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link
                href={me ? dashboardHref : '/login'}
                className="btn btn-primary"
                style={{ padding: '11px 20px', fontSize: 14 }}
              >
                <span>{me ? `Open ${me.user.role} Workspace` : 'Open Director Workspace'}</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/login"
                className="btn"
                style={{ padding: '11px 20px', fontSize: 14, background: '#ffffff' }}
              >
                Switch Role Login
              </Link>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 18,
                marginTop: 22,
                fontSize: 12.5,
                color: '#475569',
                fontWeight: 500
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={14} color="#10b981" /> Multi-role RBAC
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={14} color="#10b981" /> Real-time Sync
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={14} color="#10b981" /> Safe Sandbox
              </span>
            </div>
          </div>

          {/* Right Live Portal Preview Card */}
          <div className="lp-preview-shell">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <span style={{ width: 9, height: 9, borderRadius: 999, background: '#10b981' }} />
              <strong style={{ fontSize: 13, color: '#0f172a' }}>AVA Digital Portal &bull; Live Overview</strong>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
              <div className="lp-mini-kpi">
                <Users size={14} color="#3b82f6" />
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>Students</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Active</div>
              </div>
              <div className="lp-mini-kpi">
                <GraduationCap size={14} color="#7c3aed" />
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>Teachers</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Synced</div>
              </div>
              <div className="lp-mini-kpi">
                <CalendarDays size={14} color="#10b981" />
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>Attendance</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Live</div>
              </div>
              <div className="lp-mini-kpi">
                <BookOpen size={14} color="#f59e0b" />
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>Session</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>2026-27</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 10 }}>
              <div className="lp-mini-kpi" style={{ background: '#ffffff' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                  Attendance Breakdown
                </div>
                <svg viewBox="0 0 220 72" style={{ width: '100%', height: 64 }}>
                  <defs>
                    <linearGradient id="avaArea" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0,52 C35,44 65,60 95,40 C125,20 155,46 185,26 C202,16 212,20 220,14 L220,72 L0,72 Z"
                    fill="url(#avaArea)"
                  />
                  <path
                    d="M0,52 C35,44 65,60 95,40 C125,20 155,46 185,26 C202,16 212,20 220,14"
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="lp-mini-kpi" style={{ background: '#f5f3ff', borderColor: '#ddd6fe' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, fontWeight: 700, color: '#6d28d9' }}>
                    <Megaphone size={12} /> Recent Announcement
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
                    Term-I Exam Schedule
                  </div>
                  <div style={{ fontSize: 10.5, color: '#64748b' }}>Published across parent &amp; student apps.</div>
                </div>
                <Link
                  href="/login"
                  className="lp-mini-kpi"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', fontSize: 11.5, fontWeight: 600, color: '#334155' }}
                >
                  <span>Explore Portal</span>
                  <ArrowRight size={13} color="#7c3aed" />
                </Link>
              </div>
            </div>

            <div className="lp-float-chip" style={{ top: 18, right: -14 }}>
              <img
                src="/director-photo.jpg"
                alt="Director"
                width={22}
                height={22}
                style={{ borderRadius: 999, objectFit: 'cover', objectPosition: 'top' }}
              />
              <span>Director Dashboard Active</span>
            </div>
          </div>
        </div>
      </section>

      {/* Unified Digital Ecosystem */}
      <section id="portals" className="lp-section">
        <h2 style={{ fontSize: 26, margin: '0 0 6px', color: '#0f172a', letterSpacing: '-0.02em' }}>
          Explore Our Unified Digital Ecosystem
        </h2>
        <p style={{ fontSize: 14, color: '#64748b', margin: '0 0 24px' }}>
          Tailored workspaces for institution leaders, educators, parents, and students.
        </p>

        <div className="grid-2">
          <section className="lp-feature-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <span className="kpi-icon kpi-icon-blue" style={{ width: 42, height: 42 }}>
                <Users size={20} />
              </span>
              <h3 style={{ margin: 0, fontSize: 17 }}>Producer Administrative Portal</h3>
            </div>
            <ul style={{ fontSize: 13.5, color: '#475569', paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>
                <strong style={{ color: '#0f172a' }}>Director Workspace:</strong> Institution-wide monitoring, per-section attendance charts, financial oversight, and approvals.
              </li>
              <li>
                <strong style={{ color: '#0f172a' }}>Administrator Console:</strong> Admissions conversion, classes/sections, centralized timetable, exams, fees, and notices.
              </li>
              <li>
                <strong style={{ color: '#0f172a' }}>Teacher Dashboard:</strong> Daily attendance, digital class register, homework, assignments, study materials, and marks.
              </li>
            </ul>
          </section>

          <section className="lp-feature-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <span className="kpi-icon kpi-icon-violet" style={{ width: 42, height: 42 }}>
                <Smartphone size={20} />
              </span>
              <h3 style={{ margin: 0, fontSize: 17 }}>Family &amp; Student Portal</h3>
            </div>
            <ul style={{ fontSize: 13.5, color: '#475569', paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>
                <strong style={{ color: '#0f172a' }}>Parent Access:</strong> Multi-child switcher, live attendance updates, published results, fee receipts, and direct teacher chat.
              </li>
              <li>
                <strong style={{ color: '#0f172a' }}>Student Workspace:</strong> Personal timetable, homework, assignments, study materials, and exam schedules.
              </li>
              <li>
                <strong style={{ color: '#0f172a' }}>Mobile &amp; Web Experience:</strong> Synchronized live across both the Android mobile app and web browser.
              </li>
            </ul>
          </section>
        </div>
      </section>

      {/* School Highlights & Education Promise */}
      <section id="features" className="lp-trust">
        <div className="lp-section" style={{ paddingTop: 40, paddingBottom: 42 }}>
          <div style={{ textAlign: 'center', maxWidth: 660, margin: '0 auto 28px' }}>
            <span className="badge badge-info" style={{ padding: '4px 12px', border: '1px solid #ddd2ff', marginBottom: 10 }}>
              Shaping Bright Futures Since 2018
            </span>
            <h2 style={{ fontSize: 25, margin: '6px 0 8px', color: '#0f172a', letterSpacing: '-0.02em' }}>
              Why Families Choose The Alupi Vidyapeeth Academy
            </h2>
            <p style={{ fontSize: 14, color: '#64748b', margin: 0 }}>
              Quality education, strong values, and personal care for every learner in New Area, Rafiganj.
            </p>
          </div>

          <div className="grid-3" style={{ marginBottom: 28 }}>
            <div className="lp-feature-card" style={{ padding: 20, borderBottom: '3px solid #3b82f6' }}>
              <span className="kpi-icon kpi-icon-blue" style={{ marginBottom: 12 }}>
                <BookOpen size={18} />
              </span>
              <h3 style={{ margin: '0 0 6px', fontSize: 15.5, color: '#0f172a' }}>Strong Academic Foundation</h3>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>
                Clear concept-based teaching, regular homework, structured revisions, and timely assessments that help students build lasting confidence.
              </p>
            </div>
            <div className="lp-feature-card" style={{ padding: 20, borderBottom: '3px solid #7c3aed' }}>
              <span className="kpi-icon kpi-icon-violet" style={{ marginBottom: 12 }}>
                <GraduationCap size={18} />
              </span>
              <h3 style={{ margin: '0 0 6px', fontSize: 15.5, color: '#0f172a' }}>Caring &amp; Dedicated Teachers</h3>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>
                Supportive educators focused on individual attention, classroom discipline, curiosity, and regular updates with parents.
              </p>
            </div>
            <div className="lp-feature-card" style={{ padding: 20, borderBottom: '3px solid #10b981' }}>
              <span className="kpi-icon kpi-icon-emerald" style={{ marginBottom: 12 }}>
                <Award size={18} />
              </span>
              <h3 style={{ margin: '0 0 6px', fontSize: 15.5, color: '#0f172a' }}>Values &amp; Holistic Growth</h3>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>
                Nurturing responsible, well-rounded students by blending traditional moral values with modern digital learning.
              </p>
            </div>
          </div>

          {/* School Spotlight / Admissions Promo Banner */}
          <div
            className="hero-banner"
            style={{
              padding: '24px 28px',
              borderRadius: 18,
              alignItems: 'center'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <img
                src="/ava-logo.png"
                alt="The Alupi Vidyapeeth Academy Crest"
                width={56}
                height={56}
                style={{ objectFit: 'contain', filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.28))' }}
              />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <span className="hero-meta-pill">Academic Session 2026-27</span>
                  <span className="hero-meta-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={10} /> New Area, Rafiganj
                  </span>
                </div>
                <h3 style={{ margin: '4px 0 3px', fontSize: 19, color: '#ffffff' }}>
                  Empowering Young Minds for a Brighter Tomorrow
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: '#dbe3f8' }}>
                  Stay connected with daily classes, homework, attendance, notices, and school progress — all in one place.
                </p>
              </div>
            </div>

            <Link
              href={me ? dashboardHref : '/login'}
              className="btn"
              style={{
                background: '#ffffff',
                color: '#1e2949',
                borderColor: '#ffffff',
                padding: '10px 18px',
                fontSize: 13.5,
                fontWeight: 700
              }}
            >
              <span>{me ? 'Go to Portal' : 'Access School Portal'}</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div
            style={{
              marginTop: 22,
              textAlign: 'center',
              fontSize: 12,
              color: '#64748b'
            }}
          >
            &copy; 2026-27 <strong>The Alupi Vidyapeeth Academy</strong> &bull; New Area, Rafiganj &bull; ESTD 2018
          </div>
        </div>
      </section>
    </div>
  );
}
