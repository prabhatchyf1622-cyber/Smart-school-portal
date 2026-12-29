'use client';

import React from 'react';

export interface AttendanceDonutProps {
  classNameLabel: string;
  sectionName: string;
  totalStudents: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  notSubmitted: number;
  submissionState: string;
  percentage: number | null;
}

export function AttendanceDonutChart(props: AttendanceDonutProps) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const denom = Math.max(props.totalStudents, 1);

  const presentFrac = props.present / denom;
  const lateFrac = props.late / denom;
  const absentFrac = (props.absent + props.leave) / denom;

  const presentLen = presentFrac * circumference;
  const lateLen = lateFrac * circumference;
  const absentLen = absentFrac * circumference;

  const isNotSubmitted = props.submissionState === 'NOT_SUBMITTED';

  return (
    <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
      <svg width="92" height="92" viewBox="0 0 92 92" aria-label={`${props.classNameLabel} ${props.sectionName} attendance donut`}>
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth="10"
        />
        {!isNotSubmitted && presentLen > 0 && (
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="#0f766e"
            strokeWidth="10"
            strokeDasharray={`${presentLen} ${circumference}`}
            transform="rotate(-90 46 46)"
          />
        )}
        {!isNotSubmitted && lateLen > 0 && (
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="#d97706"
            strokeWidth="10"
            strokeDasharray={`${lateLen} ${circumference}`}
            strokeDashoffset={-presentLen}
            transform="rotate(-90 46 46)"
          />
        )}
        {!isNotSubmitted && absentLen > 0 && (
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="#b91c1c"
            strokeWidth="10"
            strokeDasharray={`${absentLen} ${circumference}`}
            strokeDashoffset={-(presentLen + lateLen)}
            transform="rotate(-90 46 46)"
          />
        )}
        <text
          x="46"
          y="50"
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill="#14213d"
        >
          {isNotSubmitted ? 'N/S' : `${props.percentage ?? 0}%`}
        </text>
      </svg>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <strong>
            {props.classNameLabel} — Sec {props.sectionName}
          </strong>
          <span className={`badge ${isNotSubmitted ? 'badge-warning' : 'badge-success'}`}>
            {isNotSubmitted ? 'Not Submitted' : 'Submitted'}
          </span>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 6 }}>
          Total: <strong>{props.totalStudents}</strong> | Present: <strong>{props.present}</strong> | Absent:{' '}
          <strong>{props.absent}</strong>
          {props.late > 0 ? ` | Late: ${props.late}` : ''}
          {props.notSubmitted > 0 ? ` | Pending: ${props.notSubmitted}` : ''}
        </div>
      </div>
    </div>
  );
}
