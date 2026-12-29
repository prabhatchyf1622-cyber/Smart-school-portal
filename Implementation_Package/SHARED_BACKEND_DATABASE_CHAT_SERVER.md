<!-- AI-readable conversion of SHARED_BACKEND_DATABASE_CHAT_SERVER.md. Historical version content is preserved. -->

# SMART SCHOOL ADMINISTRATIVE SYSTEM

# Shared Backend, Database and Unified Communication Server

Technical Implementation Specification – Version 1.0
Last Updated: 5 December 2026
Status: Implementation-ready technical baseline
Applies to: Producer Administrative Website and Consumer Parent–Student Mobile Application

This document closes the shared technical scope required by both phases. It defines the modular backend, physical database baseline, APIs, authorization, unified chat and call-request server, notifications, files, security, operations and test gates. It does not invent school-specific policy values; those remain configuration data.

# 1. TECHNICAL BASELINE

| Component | Baseline |
| --- | --- |
| Runtime | Node.js |
| Framework | NestJS |
| Language | TypeScript |
| Database | PostgreSQL |
| Web client | Next.js, React, TypeScript |
| Mobile client | React Native, Expo, TypeScript |
| API | Versioned REST over HTTPS |
| Real-time | WebSocket gateway |
| Architecture | Modular Monolith with clear domain boundaries |
| Files | Private object storage with metadata in PostgreSQL |
| Cache/queue | Redis-compatible service for sessions, rate limits and jobs |

The backend is the only system allowed to coordinate identity, authorization, source records, notifications, files, payments and communication. Clients never connect directly to PostgreSQL.

# 2. BACKEND MODULE MAP

| Module | Responsibilities | Primary records |
| --- | --- | --- |
| Identity | Users, sessions, passwords, account lifecycle | users, roles, sessions |
| School | School profile, sessions, policies, preferences | schools, academic_sessions, policies |
| Students | Official student and guardian-linked profile | students, guardians |
| Staff | Teacher/staff records and assignments | staff, teacher_assignments |
| Admissions | Applications and conversion | admission_applications, conversions |
| Classes | Classes, sections, allocations and promotion | classes, sections, enrollments |
| Academic | Attendance, register, homework, examinations, results | attendance, register, homework, exams, results |
| Timetable | Central timetable, substitutions and publication | timetable_versions, timetable_entries |
| Finance | Fees, payments, receipts, concessions, refunds, expenses | fee_items, payments, receipts, expenses |
| Reports | Read models, report jobs and exports | report_definitions, report_runs |
| Announcements | Published school communication | announcements, audiences |
| Notifications | In-app/push/email delivery and recipient state | notifications, deliveries |
| Communication | Chat, message routing, call signaling and moderation | conversations, messages, calls |
| Files | Private file metadata, scanning and access URLs | files, file_links, scan_results |
| Audit | Append-oriented activity and security events | audit_events, security_events |

# 3. PHYSICAL DATABASE BASELINE

All tables include a UUID primary key unless a domain-specific immutable identifier is required. Shared columns include created_at, updated_at, created_by where applicable, archived_at where archival is allowed, and school_id for school isolation.

| Table | Required columns | Key constraints/indexes |
| --- | --- | --- |
| users | id, school_id, email/phone, password_hash, status, last_login_at | Unique normalized identity per school; status index |
| roles | id, code, name | Unique code |
| user_roles | user_id, role_id, valid_from, valid_to | Unique active role assignment |
| sessions | id, user_id, refresh_hash, device_id, expires_at, revoked_at | User/expiry indexes; hashed secrets only |
| students | id, school_id, student_number, display_name, status, date_of_birth | Unique student_number per school |
| guardians | id, user_id, name, verified_contact_state | User link optional until verified |
| guardian_student_links | id, guardian_id, student_id, relationship, state, verified_at | Unique active guardian/student link |
| academic_sessions | id, school_id, name, starts_on, ends_on, state | No overlapping active session policy |
| classes | id, school_id, name, display_order, status | Unique active class name per school |
| sections | id, class_id, name, status | Unique section per class/session |
| enrollments | id, student_id, section_id, session_id, state, starts_on, ends_on | One active enrollment per student/session |
| attendance_records | id, enrollment_id, date, status, recorded_by, submitted_at | Unique enrollment/date |
| homework | id, section_id, subject_id, teacher_id, title, due_at, publication_state | Published scope indexes |
| assignments | id, section_id, subject_id, teacher_id, title, due_at, state | Assignment scope index |
| assignment_submissions | id, assignment_id, student_id, version, state, submitted_at | Unique assignment/student/version |
| examinations | id, session_id, name, state | Session/name index |
| examination_schedules | id, examination_id, subject_id, section_id, starts_at, ends_at, state | Conflict indexes |
| results | id, examination_id, student_id, state, published_at | Unique examination/student |
| result_items | id, result_id, subject_id, marks, grade | Unique result/subject |
| timetable_versions | id, session_id, state, published_at | One current published version per scope |
| timetable_entries | id, version_id, section_id, subject_id, teacher_id, period_id, room | Teacher/section conflict indexes |
| fee_items | id, student_id, session_id, category, amount, due_on, state | Student/session/state indexes |
| payments | id, fee_item_id, provider_reference, amount, state, confirmed_at | Unique provider_reference |
| receipts | id, payment_id, receipt_number, issued_at | Unique receipt_number |
| conversations | id, school_id, type, source_record_type, source_record_id, state | Participant and state indexes |
| conversation_participants | conversation_id, user_id, participant_role, state | Unique conversation/user |
| messages | id, conversation_id, sender_id, client_message_id, body, state, sent_at, edited_at | Unique conversation/client_message_id |
| message_receipts | message_id, user_id, delivered_at, read_at | Unique message/user |
| call_sessions | id, conversation_id, type, state, started_at, ended_at | Conversation/state index |
| call_participants | call_id, user_id, joined_at, left_at | Unique call/user |
| moderation_reports | id, conversation_id, message_id, reporter_id, state, resolution | State and queue indexes |
| notifications | id, category, source_record_type, source_record_id, title, payload_ref | Source and created_at indexes |
| notification_recipients | notification_id, user_id, read_at, delivered_at | Unique notification/user |
| files | id, storage_key, mime_type, size_bytes, scan_state, classification | Scan state and storage key unique |
| file_links | file_id, record_type, record_id, access_scope | Record lookup index |
| audit_events | id, school_id, actor_id, action, record_type, record_id, occurred_at, correlation_id | Append-only time/record indexes |

# 4. DATABASE INTEGRITY AND MIGRATIONS

- Use migration files for every schema change; no manual production schema edits.

- Use foreign keys for authoritative relationships and soft archival where history is required.

- Use unique constraints for student numbers, provider references, receipts, assignment submissions and active links.

- Use transaction boundaries for admission conversion, payment confirmation, result publication and message creation.

- Use optimistic version checks for published schedules, results, policies and editable messages.

- Use school_id and session_id filters in every domain query where applicable.

- Run migration, rollback and data-integrity checks in CI before release.

# 5. REST API CONTRACT

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| POST | /v1/auth/login | Authenticate account | Public rate-limited |
| POST | /v1/auth/refresh | Refresh session | Refresh token |
| GET | /v1/me | Current user and scopes | Authenticated |
| GET | /v1/consumer/children | Active linked children | Parent |
| GET | /v1/consumer/home | Authorized home summary | Parent/Student |
| GET | /v1/attendance | Scoped attendance | Authorized scope |
| GET | /v1/homework | Published homework | Authorized scope |
| POST | /v1/assignments/{id}/submissions | Create submission | Student/approved Parent |
| GET | /v1/timetable | Published timetable | Authorized scope |
| GET | /v1/results | Published results | Authorized scope |
| GET | /v1/fees | Scoped fee data | Authorized financial scope |
| GET | /v1/conversations | Conversation list | Participant |
| POST | /v1/conversations | Create approved conversation/request | Authorized requester |
| POST | /v1/conversations/{id}/messages | Send message | Participant |
| POST | /v1/conversations/{id}/calls | Create call session | Authorized participant |
| POST | /v1/payments/intents | Start payment intent | Authorized Parent |
| POST | /v1/payments/webhooks/{provider} | Confirm provider event | Provider signature |

All responses use a consistent envelope with data, meta, request_id and errors. Errors include code, message, field details where safe and correlation ID. Pagination uses cursor-based pagination for large lists.

# 6. AUTHORIZATION AND SECURITY

- Authenticate every protected request and validate account status, school scope and session validity.

- Authorize by role, relationship, class/section/subject assignment, publication state and workflow state.

- Use rate limits for login, recovery, messaging, file uploads, payment initiation and call requests.

- Hash passwords and refresh tokens; never store plaintext secrets.

- Use HTTPS, secure headers, CSRF protection where cookie sessions apply and strict CORS.

- Use signed short-lived URLs for private files and call access tokens.

- Emit audit/security events for authorization failures, account changes, payments, publication, messages and moderation.

- Run dependency, secret, static-analysis and vulnerability checks in CI.

# 7. UNIFIED COMMUNICATION SERVER

The unified communication server is a backend module serving Parent, Student, Administrator, Director and authorized Teacher conversations. It owns communication records, not school academic or financial records.

| Capability | Implementation contract |
| --- | --- |
| Conversation types | Support support_request, parent_admin, parent_director, parent_teacher, student_teacher and group_notice, subject to policy |
| Routing | Route by linked student, school, assigned staff scope and configured escalation; never expose personal contact details by default |
| Message states | created, sent, delivered, read, edited, retracted, rejected, quarantined |
| Real-time | WebSocket gateway with authenticated connection and conversation membership checks |
| Persistence | PostgreSQL messages and receipts; attachments in private object storage |
| Moderation | Rate limits, blocked terms/configurable rules, report queue, staff review and audit |
| Notifications | Push/in-app notification with safe preview and deep link to authorized conversation |
| Calls | Call request and WebRTC signaling; short-lived session token; media not stored by default |
| Recording | Disabled by default; if later enabled, requires separate consent, retention and storage policy |
| Retention | Configurable retention by conversation type; closure preserves audit metadata |

## 7.1 WebSocket Events

| Event | Payload minimum | Authorization |
| --- | --- | --- |
| conversation.created | conversation_id, type, participants, source_ref | Participant or authorized router |
| message.created | message_id, conversation_id, sender, body_ref, sent_at | Conversation participant |
| message.delivered | message_id, recipient, delivered_at | Recipient session |
| message.read | message_id, reader, read_at | Recipient session |
| message.updated | message_id, state, version | Sender/moderator policy |
| call.invited | call_id, conversation_id, expires_at | Authorized participant |
| call.joined | call_id, participant, joined_at | Call participant |
| call.ended | call_id, ended_by, ended_at, reason | Call participant/moderator |

## 7.2 Communication Safety Rules

- A Parent cannot message an unrelated Student or family.

- A Student cannot initiate an unrestricted private channel with an adult; configured school channels and moderation rules apply.

- A staff member sees only conversations assigned to their role and school scope.

- A Director or Administrator may be an escalation participant without exposing personal contact information.

- Report, block, mute and close actions are auditable and cannot erase the underlying safety record.

- The server rejects oversized, unscanned or unauthorized attachments.

# 8. NOTIFICATIONS, FILES AND PAYMENTS

| Service | Required behavior |
| --- | --- |
| Notifications | In-app and push delivery, recipient state, retry, safe deep links and preference enforcement |
| Files | Private storage, metadata, malware scan, MIME/size allowlist, signed access and retention |
| Payments | Provider intent, idempotency, signed webhook, confirmed state, receipt linkage and reconciliation |
| Jobs | Retries, dead-letter handling, correlation IDs and idempotent processing |

# 9. OBSERVABILITY AND OPERATIONS

- Structured logs with request_id, correlation_id, actor scope and service/module name.

- Metrics for latency, error rate, authorization failures, queue depth, notification delivery, chat connections and payment callbacks.

- Traces across website/mobile request, backend module, database, queue and external provider.

- Health endpoints for readiness, liveness, database, cache, queue, storage and notification dependencies.

- Alerting for failed backups, elevated authorization failures, payment mismatch, message delivery failure and database saturation.

- Separate development, test, staging and production environments with independent secrets.

# 10. TESTING AND RELEASE GATES

| Gate | Required evidence |
| --- | --- |
| Unit tests | Domain rules, validation, state transitions and authorization helpers |
| Integration tests | API/database, queues, notifications, storage, payment callbacks and chat persistence |
| Contract tests | Website/mobile clients match API schemas and error contracts |
| Security tests | Authorization bypass, isolation, rate limits, file access, secret leakage and WebSocket scope |
| Workflow tests | Admissions, academics, fees, communication, calls and publication states |
| Load tests | Dashboards, lists, reports, push fan-out and concurrent chat connections |
| Recovery tests | Backup restore, migration rollback, queue retry and provider callback replay |
| Release approval | All critical tests pass, unresolved risks documented, rollback plan verified |

# 11. IMPLEMENTATION ORDER

Initialize repository, environments, configuration, logging and CI.

Implement database migrations, identity, school isolation and audit foundation.

Implement Producer domain modules and API contracts.

Implement notification, file, queue and payment integration foundations.

Implement unified communication server, WebSocket gateway, messages and call signaling.

Implement Administrative Website against stable APIs.

Implement Consumer mobile app against stable APIs and deep-link contracts.

Run integration, security, performance and recovery testing.

Complete staging validation, release checklist and production rollout.

# 12. TECHNICAL COMPLETION STATUS

| Technical area | Status |
| --- | --- |
| Backend module scope | Implementation-ready baseline |
| Database physical baseline | Implementation-ready baseline; migrations must be created |
| REST API catalog | Implementation-ready baseline; schemas must be encoded and contract-tested |
| Authorization/security | Implementation-ready requirements; code and tests pending |
| Unified chat server | Implementation-ready baseline for text chat, moderation and call signaling |
| Audio/video media transport | WebRTC/TURN integration required; recording disabled by default |
| Operations and observability | Implementation-ready requirements; infrastructure setup pending |
| Test and release gates | Defined; execution pending |

Document End - Shared Backend Technical Specification Version 1.0
