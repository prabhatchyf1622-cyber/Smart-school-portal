<!-- AI-readable conversion of CONSUMER_PHASE_IMPLEMENTATION_READY.md. Historical version content is preserved. -->

# SMART SCHOOL ADMINISTRATIVE SYSTEM

# Consumer Phase – Master Planning & Decision Document

Document Version: 1.4
Last Updated: 5 December 2026
Document Status: Implementation-ready Consumer App specification with shared-backend and unified communication contracts
Version Basis: Version 1.4 preserves Version 1.3 approval reconciliation and adds mobile screen contracts, API dependencies, device behavior, communication integration and acceptance criteria.

This document begins the Consumer Phase after the Producer Phase planning baseline. It preserves the approved two-product architecture while keeping consumer-specific features clearly separated into approved baseline, proposed design, open decision and technical finalization statuses.

# 1. CONSUMER PHASE PURPOSE

The Consumer Phase defines the Parent–Student Mobile Application experience, its permissions, workflows, data consumption, notifications and integration requirements. It does not replace the Administrative Website or create a second source of truth for school records.

The Consumer Phase is planning work only. No feature in this document becomes approved merely because it is described here.

# 2. STATUS DEFINITIONS

| Status | Meaning |
| --- | --- |
| APPROVED BASELINE | Inherited from explicit Producer Phase decisions. |
| PROPOSED / APPROVAL PENDING | Recommended consumer design awaiting approval. |
| OPEN DECISION | Requires a product, school-policy or permission decision. |
| TECHNICAL FINALIZATION PENDING | Requires detailed API, data, security or platform design. |
| IMPLEMENTATION REQUIREMENT | Technical requirement consistent with the approved architecture. |

# 3. INHERITED PRODUCER PHASE BASELINE

The following decisions are treated as the Consumer Phase foundation:

- Two products exist: Administrative Website and Parent–Student Mobile Application.

- Both products use one shared backend ecosystem and one centralized database.

- Neither client connects directly to the database.

- Backend uses Node.js, NestJS and TypeScript; PostgreSQL is the database.

- The mobile application uses React Native, Expo and TypeScript.

- REST APIs are used; WebSockets may be used where real-time updates are useful.

- Modular Monolith architecture is the initial backend structure.

- School records have one authoritative owner; the mobile application consumes authorized records.

- Server-side authorization, auditability and traceable workflows are required.

Inherited baseline status: APPROVED BASELINE. Consumer-specific product behavior below remains proposed unless explicitly approved.

# 4. CONSUMER PRODUCT SCOPE

| Included in Consumer Phase | Boundary |
| --- | --- |
| Parent account and household access | Only authorized linked student records. |
| Student account and personal academic view | Only the student's permitted records. |
| Attendance information | Read-only or action-enabled behavior requires approval. |
| Homework, assignments and study material | Read and submit actions depend on approved workflow. |
| Examination schedules and results | Published or explicitly shared records only. |
| Fees and receipts | Display and payment behavior requires financial and security decisions. |
| Announcements and notifications | Audience, acknowledgement and communication rules remain pending. |
| Parent–school communication | Requires moderation, retention and safety decisions. |

Out of scope for this first Consumer Phase baseline: school administration, teacher operations, timetable ownership, student-profile creation, fee policy configuration and backend infrastructure administration.

# 5. CONSUMER USERS AND ACCOUNT MODEL

| User | Proposed access | Status |
| --- | --- | --- |
| Parent or Guardian | View linked student information and permitted family services. | Proposed / Approval Pending |
| Student | View personal academic information and complete permitted student actions. | Proposed / Approval Pending |
| Director | Existing Producer role; may view authorized consumer-facing outcomes through source modules. | Approved baseline |
| Administrator | Existing Producer role; manages source records and consumer publication where authorized. | Approved baseline |
| Teacher | Existing Producer role; creates academic records that may become consumer-visible after publication. | Approved baseline |

A Parent account must not automatically inherit a Student account, and a Student account must not automatically expose sibling or family records. Linkage, consent and visibility rules require approval.

# 6. AUTHENTICATION AND ACCOUNT LINKING

Status: Security baseline inherited; consumer account and linkage workflow proposed / approval pending.

- Use secure authentication through the shared backend; no direct database credentials are exposed to the mobile application.

- Support individual Parent and Student accounts rather than shared household passwords.

- Link a Parent to one or more authorized student records through a controlled backend relationship.

- Link a Student account only to that student's official profile.

- Require verification before a family link becomes active.

- Support session expiry, logout, device/session review where supported, password reset and account recovery.

- Record account linking, unlinking, recovery and security events in the audit history.

Open decisions: Parent verification method, Student age/consent rules, account invitation authority, account recovery authority and family-link removal workflow.

# 7. PROPOSED PARENT NAVIGATION

Status: PROPOSED / APPROVAL PENDING

| Option | Purpose | Primary data source |
| --- | --- | --- |
| Home | Family overview and urgent updates. | Published dashboards and notifications |
| My Children | Switch between linked student profiles. | Students and approved linkage |
| Attendance | View attendance and permitted explanations. | Attendance Management |
| Homework | View homework and due information. | Homework Management |
| Assignments | View assignments and permitted submissions. | Teacher Assignment Workflow |
| Examinations and Results | View published schedules, results and report cards. | Examination and Results Management |
| Fees and Receipts | View obligations, payments and authorized receipts. | Fees & Finance |
| Announcements | Read school announcements and notices. | Announcements |
| Messages | Use approved parent–school communication. | Communication service |
| Profile and Settings | Manage consumer account and notification preferences. | Identity and preferences |

# 8. PROPOSED STUDENT NAVIGATION

Status: PROPOSED / APPROVAL PENDING

| Option | Purpose | Boundary |
| --- | --- | --- |
| Home | Personal academic overview. | The signed-in student's records only |
| My Classes | Current class and subject context. | Read-only structure from Classes & Sections |
| Attendance | View personal attendance. | No correction unless separately approved |
| Homework | View current and historical homework. | Published or shared records |
| Assignments | View and submit assignments. | Assigned student scope |
| Study Materials | Access permitted learning materials. | Teacher-published materials |
| Timetable | View published personal timetable. | Centralized Timetable Management source |
| Examinations and Results | View published schedules and results. | Published/authorized records |
| Announcements | Read student-facing notices. | Published audience rules |
| Profile and Settings | Manage personal account settings. | No official profile editing by default |

# 9. PARENT HOME AND STUDENT HOME

Dashboards are summaries and shortcuts. They must not create competing operational records.

| Home area | Parent view | Student view |
| --- | --- | --- |
| Identity | Selected child or family context | Student name and session |
| Attendance | Linked student summary | Personal attendance summary |
| Academic work | Homework and assignment status | Personal due work and submissions |
| Examinations | Upcoming and published results | Personal schedule and results |
| Fees | Linked student fee summary | Only if explicitly permitted |
| Notifications | Parent audience notifications | Student audience notifications |

Loading, empty, stale-data and error states must be visible. A missing or delayed record must not be shown as zero, absent, unpaid or completed without source confirmation.

# 10. CONSUMER FUNCTIONAL MODULES

| Module | Consumer capability | Status |
| --- | --- | --- |
| Attendance | View attendance, dates, status and permitted explanation/request flow. | Proposed |
| Homework | View homework, due dates, instructions and completion state. | Proposed |
| Assignments | View, submit and track permitted assignments. | Proposed |
| Study Materials | View or download authorized teacher materials. | Proposed |
| Timetable | View published class/subject timetable. | Proposed; central source |
| Examinations | View published examination schedules. | Proposed |
| Results | View published marks, results and report cards. | Proposed |
| Fees | View fee obligations, payments and receipts. | Proposed; payment policy pending |
| Announcements | View published notices and events. | Proposed |
| Notifications | Receive, read and manage permitted notification state. | Proposed |
| Communication | Send/receive approved messages or requests. | Open decision |

# 11. CORE CONSUMER WORKFLOWS

## 11.1 Parent account and student-link workflow

Parent account is created or invited through an approved authority.

Parent completes the required verification.

System creates a pending link to the official student record.

Authorized workflow confirms or rejects the link.

Parent sees only active linked records.

Link changes and removal remain auditable.

## 11.2 Homework and assignment submission

Teacher publishes homework or assignment for an assigned class, section and subject.

Consumer application displays the item to the authorized Parent/Student audience.

Student optionally submits permitted work before the due date.

Backend validates ownership, deadline and file restrictions.

Teacher reviews the submission and records permitted feedback.

Parent sees permitted status; Student sees personal submission history.

## 11.3 Published result viewing

Authorized staff verifies and publishes results in the source module.

Notification is generated only after the publication state is confirmed.

Parent and Student receive only the permitted result view.

Corrections create a controlled history and revised publication state.

## 11.4 Fee and receipt viewing

Fees & Finance creates the authoritative obligation or transaction.

Consumer application requests the permitted current status.

Successful payments link to the authoritative receipt.

Failed, cancelled or pending transactions are shown with their actual state.

Any online payment provider integration requires separate approval and technical security review.

# 12. CONSUMER PERMISSION MATRIX

This is a proposal for review. It does not override the Producer Phase action-level matrix.

| Action | Parent | Student | Source owner |
| --- | --- | --- | --- |
| View linked profile | Allowed | Own profile only | Students |
| View attendance | Linked student | Own record | Attendance Management |
| Request attendance correction | Proposed | Proposed | Attendance workflow |
| View homework | Linked student | Own assigned work | Homework Management |
| Submit assignment | Open decision | Proposed | Teacher Assignment Workflow |
| View study materials | If permitted | Allowed for published material | Teachers |
| View timetable | Linked student | Own published timetable | Centralized Timetable Management |
| View results | Linked student after publication | Own result after publication | Results Management |
| View fees and receipts | Linked student | Open decision | Fees & Finance |
| Read announcements | Audience-based | Audience-based | Announcements |
| Send message/request | Open decision | Open decision | Communication workflow |
| Edit official school record | No by default | No by default | Administrative source module |

# 13. DATA OWNERSHIP AND INTEGRATION

| Consumer information | Authoritative owner | Consumer behavior |
| --- | --- | --- |
| Student profile | Students | Read authorized fields only |
| Family link | Identity/linkage service | Read active links only |
| Class and section | Classes & Sections | Read current published allocation |
| Attendance | Attendance Management | Read current status and history |
| Homework | Homework Management | Read published/shared items |
| Assignments | Teacher Assignment Workflow | Read and submit through controlled API |
| Timetable | Centralized Timetable Management | Read published timetable |
| Results | Results Management | Read published result state |
| Fees and receipts | Fees & Finance | Read linked financial data |
| Announcements | Announcements | Read published audience content |
| Notifications | Notification service | Read and update recipient state |

The mobile application must not cache or retain more personal data than necessary for its approved features. Local storage, offline mode and notification payloads require privacy review.

# 14. CONSUMER API REQUIREMENTS

Status: IMPLEMENTATION REQUIREMENT with technical finalization pending.

- Use versioned REST endpoints through the shared backend.

- Return only fields authorized for the authenticated Parent or Student context.

- Use pagination and server-side filtering for lists and history.

- Use idempotency for submissions, payment attempts and retry-sensitive operations.

- Use explicit publication and visibility states for results, announcements, homework and timetable data.

- Return safe validation, authorization, conflict, not-found and server-error responses.

- Record consumer reads or sensitive access events where required by the final audit policy.

| API group | Representative operations | Status |
| --- | --- | --- |
| Identity | Login, logout, refresh, recovery, device/session management | Technical finalization pending |
| Family links | List links, request link, verify link, remove link | Open decision |
| Consumer home | Load authorized summaries and notification count | Proposed |
| Academic | Attendance, homework, assignments, timetable, examinations, results | Proposed |
| Finance | Fee status, transactions, receipts, payment initiation if approved | Open decision |
| Communication | Announcements, notifications, messages or requests | Open decision |

# 15. SECURITY, PRIVACY AND SAFETY

- Enforce Parent and Student authorization on every backend request.

- Prevent horizontal access between unrelated families or students.

- Protect tokens, sessions, files, notification payloads and local device data.

- Do not expose internal identifiers, private staff data or unpublished results.

- Use secure password handling, rate limiting, session expiry and suspicious-login detection.

- Require additional verification for sensitive account, linkage, payment or communication actions where approved.

- Define retention and deletion rules for messages, uploads, submissions and notification history.

- Use child-safety and communication moderation requirements before enabling direct messaging.

Open decisions: age-based Student access, guardian consent, communication moderation, data retention, payment security, device loss response and notification privacy on lock screens.

# 16. NOTIFICATIONS AND COMMUNICATION

| Event | Possible audience | Publication condition |
| --- | --- | --- |
| New homework | Student and linked Parent | Homework is published and audience is authorized |
| Assignment due reminder | Student and linked Parent | Reminder policy is approved |
| Examination schedule | Student and linked Parent | Schedule is published |
| Result publication | Student and linked Parent | Result is verified and published |
| Fee update or receipt | Linked Parent; Student only if approved | Financial event is confirmed |
| Announcement | Selected audience | Announcement is published |
| Message/request update | Participants | Communication workflow is approved |

Notifications must link to a source record or approved message. A notification is not a second source of truth.

# 17. OFFLINE, SYNCHRONIZATION AND DEVICE BEHAVIOR

Status: TECHNICAL FINALIZATION PENDING.

- The initial release may prefer online-first behavior for sensitive records.

- If offline access is approved, only explicitly permitted and encrypted data may be stored locally.

- Offline submissions require clear pending/sent/failed state and safe retry behavior.

- Conflicts must never silently overwrite the authoritative server record.

- Logout, account unlinking and remote session revocation must clear or invalidate local protected data.

- Push notifications must not reveal sensitive content in the device preview unless approved.

# 18. VALIDATION AND ERROR REQUIREMENTS

| Situation | Required behavior |
| --- | --- |
| Expired session | Ask the user to sign in again without losing safe context. |
| Unauthorized record | Show a safe access message without revealing record existence. |
| Unpublished result | Do not display it as a result to the consumer. |
| Failed submission | Preserve a safe retry state and avoid duplicate submissions. |
| Stale data | Show last-updated context or refresh requirement. |
| No linked student | Show link/setup state, not an empty school record. |
| Network failure | Show retry and offline state where supported. |
| Payment uncertainty | Never show success until backend/provider confirmation exists. |

# 19. CONSUMER TESTING PLAN

| Testing area | Minimum coverage |
| --- | --- |
| Authentication | Login, logout, expiry, recovery, session revocation |
| Family isolation | Parent cannot access unrelated student records |
| Student isolation | Student sees only own permitted data |
| Publication state | Draft/unpublished records never appear as published |
| Academic workflows | Attendance, homework, assignment, timetable, examination and result views |
| Finance | Fee status, receipt linking and failed/pending state |
| Notifications | Audience, delivery, read state and safe payload |
| Security | Authorization bypass, rate limits, file access and data leakage |
| Device behavior | Supported devices, permissions, storage and lost-device response |
| Performance | Home loading, lists, search, refresh and notification handling |

Every consumer requirement must map to a test case, expected result, authorization rule and source record.

# 20. NON-FUNCTIONAL REQUIREMENTS

- Responsive interaction for normal Parent and Student use.

- Clear loading, empty, error and last-updated states.

- Secure and maintainable mobile code with environment-specific configuration.

- Support for the approved Android and iOS range after technical review.

- Readable layouts, accessible labels, usable contrast and clear status communication.

- Crash reporting and operational monitoring without collecting unnecessary personal content.

- Controlled app updates and backend compatibility for supported client versions.

Numeric performance, availability, device and accessibility targets remain TECHNICAL FINALIZATION PENDING.

# 21. CONSUMER PHASE OPEN DECISION REGISTER

| ID | Decision required | Status |
| --- | --- | --- |
| CP-01 | Approve Parent navigation and Home structure | Approval Pending |
| CP-02 | Approve Student navigation and Home structure | Approval Pending |
| CP-03 | Approve Parent-to-student linking and verification workflow | Open Decision |
| CP-04 | Approve Student age, consent and account rules | Open Decision |
| CP-05 | Approve attendance correction/request behavior | Open Decision |
| CP-06 | Approve assignment submission and file rules | Open Decision |
| CP-07 | Approve fee display and online payment scope | Open Decision |
| CP-08 | Approve Parent–school communication model and moderation | Open Decision |
| CP-09 | Approve notification categories, timing and lock-screen privacy | Open Decision |
| CP-10 | Approve offline mode and local-storage behavior | Technical Finalization Pending |
| CP-11 | Approve consumer API contracts and data dictionary | Technical Finalization Pending |
| CP-12 | Approve privacy, retention and child-safety requirements | Open Decision |
| CP-13 | Approve device, accessibility and performance targets | Technical Finalization Pending |

No open decision in this register should be silently marked Approved. Once a decision is approved, it must be added to the master document, decision register, version history and affected workflows.

# 22. CONSUMER PHASE COMPLETION CRITERIA

Parent and Student roles, account linking and visibility rules are approved.

Parent and Student navigation and dashboard structures are approved.

Each consumer module has an owner, visibility rule and source API.

Consumer workflows and state transitions are documented.

Sensitive actions have explicit permissions and audit requirements.

API contracts, data fields and error responses are finalized.

Security, privacy, consent and child-safety requirements are reviewed.

Offline, notification, file and payment behavior is decided or explicitly deferred.

Test cases map to requirements and source-module integration.

The final Consumer Phase handoff package is approved.

# 23. CURRENT CONSUMER PHASE STATUS

| Area | Status |
| --- | --- |
| Consumer product existence | Approved baseline |
| Shared backend and database integration | Approved baseline |
| Parent experience | Planning started; approval pending |
| Student experience | Planning started; approval pending |
| Consumer workflows | Proposed; approval pending |
| Consumer permissions | Proposed; policy decisions pending |
| Consumer APIs and data contracts | Technical finalization pending |
| Security, privacy and consent | Baseline inherited; consumer details pending |
| Consumer implementation | Not started in this document |

Consumer Phase documentation status: Initial planning baseline complete for review; not ready for final development handoff until the open decisions and technical finalization items are resolved.

Core Consumer Phase Principle
ONE PARENT–STUDENT MOBILE APPLICATION
ONE SHARED BACKEND ECOSYSTEM
ONE CENTRALIZED DATABASE
ONE AUTHORITATIVE SOURCE PER RECORD
AUTHORIZED FAMILY AND STUDENT ACCESS
AUDITABLE CONSUMER WORKFLOWS

End of Consumer Phase Version 1.0 historical content; Version 1.1 detailed Parent Interface extension continues below

# 24. VERSION 1.1 CHANGE LOG

| Change | Status | Treatment |
| --- | --- | --- |
| Parent navigation and Home | Detailed proposal | Expanded without approval claim |
| Parent-to-student linking | Open decision | Workflow and safety boundaries documented |
| Parent attendance, homework, assignments, results and fees | Detailed proposal | Source ownership preserved |
| Parent permissions and notifications | Proposal / policy pending | No automatic access or publication assumed |
| Parent interface readiness | Not complete | Approval register updated below |

Duplication audit result: the Parent mobile experience remains a consumer view and controlled action surface. It does not create a second Student, Attendance, Homework, Result, Fee or Announcement record owner.

# 25. PARENT INTERFACE DETAILED PLANNING

Status: PROPOSED / APPROVAL PENDING

The Parent interface is designed for a guardian who may be linked to one or more official Student profiles. The selected child context must always be visible when a screen contains student-specific information.

## 25.1 Parent Navigation Baseline

| No. | Navigation item | Purpose | Status |
| --- | --- | --- | --- |
| 1 | Home | Family overview, urgent updates and shortcuts. | Proposed |
| 2 | My Children | View and switch between active linked students. | Proposed |
| 3 | Attendance | View attendance and permitted requests. | Proposed |
| 4 | Homework | View homework, due dates and completion state. | Proposed |
| 5 | Assignments | View permitted assignments and submission state. | Proposed |
| 6 | Examinations & Results | View published schedules, results and report cards. | Proposed |
| 7 | Fees & Receipts | View fee obligations, payments and authorized receipts. | Proposed |
| 8 | Announcements | Read published parent-facing notices. | Proposed |
| 9 | Messages | Use approved school communication or requests. | Open decision |
| 10 | Profile & Settings | Manage account and notification preferences. | Proposed |

Navigation items may be hidden when the user has no permission, but backend authorization remains mandatory. Hiding a menu item is not a security control.

## 25.2 Parent Home

| Home area | Recommended content | Source |
| --- | --- | --- |
| Selected Child | Child name, class, section and current academic session. | Students and Classes & Sections |
| Attendance Summary | Current attendance summary and last update time. | Attendance Management |
| Academic Work | Homework and assignment items requiring attention. | Homework and Teacher Assignment Workflow |
| Upcoming Examinations | Published examination schedule for the selected child. | Examination Management |
| Recent Results | Recently published result or report-card status. | Results Management |
| Fee Summary | Current authorized fee status and recent receipt link. | Fees & Finance |
| Announcements | Unread parent-facing notices. | Announcements and Notifications |
| Quick Actions | Open the owning module; no new record is created by the card. | Navigation shortcuts |

- A child switcher must be visible whenever more than one active link exists.

- The Home screen must display the data timestamp or refresh context for dynamic summaries.

- Unpublished, unauthorized or stale source records must not appear as current consumer information.

- Zero, empty, loading, offline and error states must be distinguishable.

## 25.3 My Children and Family Linking

| State | Parent view | Allowed next action |
| --- | --- | --- |
| No linked child | Setup message only; no student records shown. | Start approved link request or contact school |
| Link pending | Pending verification status and request date. | Cancel request if approved policy permits |
| Link active | Child profile summary and available modules. | Open child context |
| Link rejected | Safe rejection state without unnecessary private details. | Submit corrected request if permitted |
| Link suspended | Access temporarily unavailable. | Follow approved re-verification path |
| Link removed | Historical link not shown as active. | Start a new authorized request if permitted |

Open decisions: who may approve a family link, what evidence is required, whether a Parent may request removal, whether a Student or school administrator must confirm, and how guardian disputes are handled.

## 25.4 Parent Attendance

| Screen | Fields or information | Action boundary |
| --- | --- | --- |
| Attendance Summary | Selected child, session, date range, present/absent/late/leave totals. | View only by default |
| Attendance Calendar | Date, status, source update time and permitted remarks. | View only by default |
| Attendance Detail | Class, section, date, status and source record context. | No direct editing |
| Attendance Request | Date, request type, explanation and attachments if approved. | Creates request, not attendance correction |
| Request History | Request status, decision date and permitted remarks. | View linked requests |

A Parent request must not change Attendance Management directly. The authoritative module must process any correction through an approved workflow with actor, timestamp and decision history.

## 25.5 Parent Homework

| View | Information | Status behavior |
| --- | --- | --- |
| Homework List | Subject, title, class/section, issue date, due date and state. | Published items only |
| Homework Detail | Instructions, attachments, teacher and source update time. | Read authorized content |
| Completion View | Completion or submission status where source supports it. | Do not infer completion from opening |
| History | Previous published homework and status. | Session and retention policy applies |

Parents may view linked-student homework. Whether a Parent may mark completion, upload work or submit on behalf of a Student is an Open Decision and must not be assumed.

## 25.6 Parent Assignments

| Capability | Default proposal | Decision status |
| --- | --- | --- |
| View assignment | Parent can view linked Student assignment details. | Proposed |
| View submission state | Parent can see submitted, pending, late or returned state where permitted. | Proposed |
| Upload on behalf of Student | Disabled by default; enable only after approval. | Open decision |
| View teacher feedback | Show published or released feedback only. | Proposed |
| Edit marks or feedback | Never available to Parent. | Boundary requirement |

## 25.7 Parent Examinations and Results

| Area | Parent view | Visibility rule |
| --- | --- | --- |
| Examination Schedule | Published examination name, date, subject and class/section. | Published records only |
| Result Summary | Published result status for selected child. | Verified and published only |
| Subject Result | Authorized subject marks, grade or result fields. | Exact fields require approval |
| Report Card | Published report card or downloadable document. | Document access controlled |
| Correction History | Revised publication status where appropriate. | Do not expose internal audit details by default |

Draft, unverified or unpublished results must never appear in the Parent application. A correction must use the Results Management source workflow and preserve previous history according to the approved policy.

## 25.8 Parent Fees and Receipts

| Area | Information | Status |
| --- | --- | --- |
| Fee Summary | Payable, paid, pending and overdue amounts for selected child. | Proposed |
| Fee Detail | Category, amount, due date, status and session. | Proposed |
| Transaction History | Reference, amount, date, mode and confirmed status. | Proposed |
| Receipt | Authorized receipt linked to successful transaction. | Proposed |
| Online Payment | Payment initiation, provider return and confirmation. | Open decision |
| Concession/Refund | Permitted request status and decision information. | Open decision |

- Pending, failed and cancelled transactions must not be shown as successful payments.

- The mobile application must not independently calculate a final financial balance if the backend provides an authoritative balance.

- Payment provider integration, refund authority, payment confirmation and receipt timing require separate approval and security review.

## 25.9 Parent Announcements and Notifications

| Notification type | Parent behavior | Required source state |
| --- | --- | --- |
| School Announcement | Read, open details and acknowledge if required. | Published to Parent audience |
| Homework Update | Open linked homework item. | Published homework |
| Examination Update | Open published schedule. | Published examination schedule |
| Result Publication | Open published result. | Verified and published result |
| Fee Receipt | Open confirmed receipt. | Successful confirmed transaction |
| Request Update | Open permitted request history. | Workflow state changed |

Push notification text must not expose sensitive marks, fee amounts or private remarks on a locked device unless the privacy policy explicitly allows it.

## 25.10 Parent Profile and Settings

- Display Parent account identity and verified contact details.

- Allow permitted notification preferences without overriding school-required notices.

- Allow password, session and device-security actions through the shared identity service.

- Show active linked children and link status without exposing unrelated families.

- Provide logout and account recovery paths.

- Require re-authentication for sensitive account or linkage changes where approved.

# 26. PARENT ACTION-LEVEL PERMISSION PROPOSAL

Status: PROPOSED / APPROVAL PENDING

| Action | Parent default | Requires separate approval |
| --- | --- | --- |
| View linked child profile | Allowed for active verified link | No |
| Switch child context | Allowed among active linked children | No |
| View attendance | Allowed | Exact fields |
| Request attendance correction | Not enabled by default | Yes |
| View homework | Allowed for published linked-child work | No |
| Submit homework/assignment | Not enabled by default | Yes |
| View published timetable | Allowed | No |
| View published results | Allowed | Exact result fields |
| View fees and receipts | Allowed for linked child if financial access is granted | Yes |
| Initiate online payment | Not enabled by default | Yes |
| Read announcements | Audience-based | No |
| Send school message/request | Not enabled by default | Yes |
| Edit official school records | Never allowed | Boundary |

Parent access is relationship-scoped, not school-wide. Every API request must evaluate account status, active family link, selected student, audience, publication state and permission policy.

# 27. PARENT DATA AND API CONTRACT NEEDS

| Resource | Minimum response context | Protection |
| --- | --- | --- |
| Parent profile | Account ID, display name, verified contact state | Own account only |
| Linked child | Student ID reference, display name, class/section and link state | Active verified links only |
| Attendance | Date range, status summary, update time and source reference | Selected linked child |
| Homework | Item ID, subject, title, issue/due date, publication and status | Published linked-child scope |
| Assignment | Item ID, subject, due date, submission state and released feedback | Assigned linked-child scope |
| Timetable | Published entries for class/section/subject and session | Published selected-child scope |
| Result | Published result reference, period, permitted marks/grades and publication time | Verified published scope |
| Fee | Obligation, status, amount and receipt reference where authorized | Financial access policy |
| Notification | Notification ID, category, title, read state and safe deep link | Audience and account scope |

API responses should not return internal notes, unrelated identifiers, hidden recipients, unpublished values or data belonging to another linked relationship.

# 28. PARENT WORKFLOW AND DUPLICATION AUDIT

| Workflow | Consumer role | Authoritative owner | Duplicate prevention |
| --- | --- | --- | --- |
| Family linking | Parent requests/uses link | Identity/linkage workflow | No manual copy of student profile |
| Attendance viewing | Parent reads summary/detail | Attendance Management | No Parent attendance store |
| Homework viewing | Parent reads published work | Homework Management | No dashboard homework copy |
| Assignment submission | Student or approved Parent action | Teacher Assignment Workflow | Submission links to original assignment |
| Result viewing | Parent reads published result | Results Management | No consumer result publication path |
| Fee viewing/payment | Parent reads or pays if approved | Fees & Finance | Provider confirmation required |
| Announcement reading | Parent reads audience content | Announcements | Notifications link to source announcement |
| Message/request | Parent creates request if approved | Communication/Approvals | One request record and status history |

The Parent application may repeat a navigation label or summary card, but it must not create a competing record owner, correction path, publication path or approval authority.

# 29. PARENT-SPECIFIC OPEN DECISIONS

| ID | Decision | Status |
| --- | --- | --- |
| CP-01 | Approve Parent navigation and Home structure | Approval Pending |
| CP-03 | Approve Parent-to-student linking and verification workflow | Open Decision |
| CP-04 | Approve guardian consent and Student age rules | Open Decision |
| CP-05 | Approve Parent attendance correction/request workflow | Open Decision |
| CP-06 | Approve Parent submission on behalf of Student | Open Decision |
| CP-07 | Approve Parent fee visibility and online payment scope | Open Decision |
| CP-08 | Approve Parent–school messaging and moderation | Open Decision |
| CP-09 | Approve Parent notification categories and privacy behavior | Open Decision |
| CP-12 | Approve Parent data retention, consent and child-safety requirements | Open Decision |

No Parent-specific feature is marked Approved in Version 1.1. The Producer Phase architecture is approved; the Parent product behavior now requires review and decisions.

# 30. NEXT CONSUMER PHASE STEP

Review and approve or revise CP-01 Parent navigation and Home structure.

Resolve CP-03 and CP-04 family linking, guardian consent and Student access rules.

Resolve CP-05 through CP-09 operational permissions, payments, communication and notifications.

Freeze Parent requirements before designing the Student interface at the same depth.

Update this document's decision register and version history after each approved decision.

End of Consumer Phase Version 1.1 historical content; Version 1.2 detailed Student Interface extension continues below

# 31. VERSION 1.2 CHANGE LOG

| Change | Status | Treatment |
| --- | --- | --- |
| Student navigation and Home | Detailed proposal | Expanded without approval claim |
| Student academic access | Proposal / permission pending | Limited to the signed-in Student |
| Student homework, assignments and materials | Detailed proposal | Teacher source ownership preserved |
| Student timetable, examinations and results | Detailed proposal | Published/authorized data only |
| Student safety, consent and communication | Open decision | No direct messaging or broad profile editing assumed |

Duplication audit result: the Student application consumes the official Student, Academic, Timetable and Results records. It does not create a second academic database, marks-entry path, timetable owner or publication workflow.

# 32. STUDENT INTERFACE DETAILED PLANNING

Status: PROPOSED / APPROVAL PENDING

The Student interface is personal to the signed-in Student. It must use the official Student profile and current academic-session allocation from the shared backend. A Student must not see another Student's records, even when both belong to the same class or household.

## 32.1 Student Navigation

| No. | Navigation item | Purpose | Status |
| --- | --- | --- | --- |
| 1 | Home | Personal academic overview and tasks. | Proposed |
| 2 | My Classes | Current class, section and subject context. | Proposed |
| 3 | Attendance | View personal attendance and permitted requests. | Proposed |
| 4 | Homework | View assigned homework and due dates. | Proposed |
| 5 | Assignments | View, submit and track assignments. | Proposed |
| 6 | Study Materials | Access authorized teacher-published materials. | Proposed |
| 7 | Timetable | View published personal timetable. | Proposed |
| 8 | Examinations & Results | View published schedules, results and report cards. | Proposed |
| 9 | Announcements | Read student-facing notices. | Proposed |
| 10 | Messages | Use approved school communication if enabled. | Open decision |
| 11 | Profile & Settings | Manage permitted account settings. | Proposed |

Student navigation must be generated from the Student's authorized scope and current enrollment context. It must not be used to expose administrative controls.

## 32.2 Student Home

| Home area | Recommended content | Source |
| --- | --- | --- |
| Welcome | Student name, school name, session, date and day. | Students and School Settings |
| My Classes | Current class, section, subjects and class-teacher context. | Classes & Sections and Teachers & Staff |
| Today's Timetable | Published periods, subjects and rooms where available. | Centralized Timetable Management |
| Attendance | Personal attendance summary and latest update. | Attendance Management |
| Due Work | Homework and assignments requiring attention. | Homework and Assignment Workflow |
| Study Materials | Recently published learning materials. | Teacher workflow |
| Examinations | Next published examination information. | Examination Management |
| Results | Latest published result or report-card status. | Results Management |
| Notifications | Student-facing unread notices and updates. | Notification service |

- Home must show the current selected academic session and last refresh context.

- A Student must never be shown another Student's summary because of shared class membership.

- Unpublished, unverified or unauthorized records must be excluded at the backend.

- The interface must distinguish no data, not yet submitted, not published, loading, offline and error states.

## 32.3 My Classes and Subjects

| View | Information | Action boundary |
| --- | --- | --- |
| Current Class | Class, section, academic session and status. | Read-only |
| Subjects | Subject name and assigned Teacher where permitted. | Read-only |
| Class Teacher | Name and permitted contact/notice context. | Read-only |
| Student List | Not displayed by default; only approved peer features may expose limited information. | Open decision |
| Previous Sessions | Historical class/section context if approved. | Open decision |

The Student application must not allow a Student to change class, section, subject allocation, official name, admission record or academic-session placement.

## 32.4 Student Attendance

| Screen | Fields or information | Action boundary |
| --- | --- | --- |
| Attendance Summary | Session, date range, present/absent/late/leave totals. | View only by default |
| Attendance Calendar | Date, status and last update time. | View only |
| Attendance Detail | Class, section, date and source context. | No editing |
| Attendance Request | Explanation or request details if approved. | Creates request, not correction |
| Request History | Request state and permitted decision remarks. | View own requests |

Not Submitted must remain a submission state rather than being converted to Absent. A Student request must pass through the approved Attendance workflow and must not edit the source record directly.

## 32.5 Student Homework

| View | Information | Student action |
| --- | --- | --- |
| Homework List | Subject, title, issue date, due date and status. | Open item |
| Homework Detail | Instructions, attachments and Teacher/source context. | Read |
| Completion State | Not started, in progress, submitted or late where supported. | Update only through approved workflow |
| History | Previous published homework for the Student's scope. | Read |

Opening homework must not automatically mark it complete. Completion and submission states must come from the authoritative academic workflow.

## 32.6 Student Assignments

| Capability | Recommended behavior | Status |
| --- | --- | --- |
| View assignment | Show published assignment for assigned class, section and subject. | Proposed |
| Create draft submission | Allow Student to prepare work if the workflow supports drafts. | Open decision |
| Submit assignment | Submit before due date through an idempotent backend operation. | Proposed |
| Replace submission | Allow only while the source workflow permits replacement. | Open decision |
| View feedback | Show released Teacher feedback and marks where authorized. | Proposed |
| Withdraw submission | Not enabled by default. | Open decision |

- Every submission must link to the original assignment and Student account.

- The backend must prevent cross-student submission, duplicate final submission and unauthorized late submission.

- File type, size, malware scanning and retention rules must be finalized before uploads are enabled.

- A Parent may view submission state only according to the approved Parent permission policy.

## 32.7 Study Materials

| Material information | Recommended behavior |
| --- | --- |
| Title and subject | Display the Teacher-published material context. |
| Class and section | Show only where the Student is authorized. |
| Description | Display safe published description. |
| Attachment | Download or open only after backend access check. |
| Publication state | Only published material is visible. |
| History | Retain or archive according to retention policy. |

Study Materials must not become a public file repository. File access is controlled by the source record, Student scope and current publication state.

## 32.8 Student Timetable

| View | Information | Owner |
| --- | --- | --- |
| Today | Period, time, subject, class/section and room where available. | Centralized Timetable Management |
| Week | Published timetable entries for the current session. | Centralized Timetable Management |
| Substitution | Published temporary Teacher or room change. | Centralized Timetable Management |
| History | Previous timetable versions only if approved. | Centralized Timetable Management |

The Student application is a timetable consumer. It must not create, edit, publish, substitute or resolve timetable conflicts.

## 32.9 Student Examinations and Results

| Area | Student view | Visibility rule |
| --- | --- | --- |
| Examination Schedule | Published examination name, subject, date, time and permitted room. | Published records only |
| Result Summary | Published result status for the signed-in Student. | Verified and published only |
| Subject Result | Permitted marks, grade or result fields. | Exact fields require approval |
| Report Card | Published report card or authorized document. | Access controlled |
| Correction State | Revised result notice where appropriate. | No internal notes by default |

Draft, unverified or unpublished results must never be visible to the Student. The Student cannot verify, edit or publish results.

## 32.10 Student Announcements and Messages

| Feature | Default proposal | Status |
| --- | --- | --- |
| Read announcements | Read notices published to the Student audience. | Proposed |
| Acknowledge notice | Enable only where the school explicitly requires acknowledgement. | Open decision |
| Reply to announcement | Disabled by default. | Open decision |
| Direct messaging | Disabled until safety, moderation and retention are approved. | Open decision |
| Help/request form | Possible controlled request path to school. | Open decision |

Student communication must include appropriate safety, moderation, reporting and escalation controls before direct messaging is considered.

## 32.11 Student Profile and Settings

- Display the Student's permitted identity and account information.

- Allow password, session and device-security actions through the shared identity service.

- Allow notification preferences within school-required limits.

- Do not allow direct editing of official admission, class, section, guardian or result records.

- Provide logout, account recovery and safe device/session revocation.

# 33. STUDENT ACTION-LEVEL PERMISSION PROPOSAL

Status: PROPOSED / APPROVAL PENDING

| Action | Student default | Requires separate approval |
| --- | --- | --- |
| View own profile | Allowed | Exact fields |
| View class and subjects | Allowed | No |
| View attendance | Allowed | No |
| Request attendance correction | Not enabled by default | Yes |
| View homework | Allowed for published assigned work | No |
| Submit assignment | Proposed | Submission and late rules |
| Replace assignment submission | Not enabled by default | Yes |
| View study materials | Allowed for published assigned material | No |
| View timetable | Allowed for published own scope | No |
| View published results | Allowed | Exact result fields |
| View fees | Not enabled by default | Yes |
| Read announcements | Audience-based | No |
| Send message/request | Not enabled by default | Yes |
| Edit official records | Never allowed | Boundary |

Student permissions are limited by the Student account, official Student ID, current academic session, assigned class/section/subject and record publication state.

# 34. STUDENT WORKFLOW SPECIFICATIONS

## 34.1 Assignment submission

Student opens a published assignment assigned to the Student's class, section and subject.

System confirms account, assignment state, due date and submission eligibility.

Student prepares or uploads permitted work.

Backend validates file, ownership, size, type and duplicate submission rules.

Student reviews the submission summary and confirms submission.

Backend records submission ID, Student, timestamp, version and source assignment.

Teacher receives the submission state through the source workflow.

Student sees submitted, returned, graded or correction-required state as authorized.

## 34.2 Student result viewing

Results Management verifies and publishes the result.

Notification service creates a safe Student notification if configured.

Student requests the published result through the shared backend.

Backend checks Student identity and result ownership.

Student sees only the permitted result fields and published documents.

Any correction is represented by the source module's revised publication state.

## 34.3 Student timetable viewing

Centralized Timetable Management publishes the applicable timetable version.

Student requests the current published entries for the official allocation.

Backend filters by Student class, section, subjects and session.

Temporary substitution appears only after it is published by the timetable owner.

Student cannot alter the timetable or report a conflict through an administrative operation.

# 35. STUDENT DATA AND API CONTRACT NEEDS

| Resource | Minimum response context | Protection |
| --- | --- | --- |
| Student profile | Student ID reference, permitted display identity and session | Own Student account only |
| Class context | Class, section, subjects and current session | Current official allocation |
| Attendance | Date range, status summary, update time and source reference | Own record only |
| Homework | Item ID, subject, title, issue/due date, publication and status | Published assigned scope |
| Assignment | Item ID, due date, submission state and released feedback | Own assignment scope |
| Study material | Material ID, title, subject, publication and attachment reference | Published assigned scope |
| Timetable | Published entries, session, period and change state | Own current allocation |
| Result | Published result reference, permitted marks/grades and publication time | Own verified published scope |
| Notification | Category, title, safe deep link and read state | Student audience only |

The API must not return guardian private data, unrelated Student records, internal Teacher notes, unpublished values, hidden marks or administrative controls to the Student application.

# 36. STUDENT-SPECIFIC DUPLICATION AND SAFETY AUDIT

| Area | Allowed relationship | Risk prevented |
| --- | --- | --- |
| Student Home vs source modules | Summary and shortcut only | No second academic database |
| Assignment submission vs Teacher workflow | Submission linked to original assignment | No duplicate assignment or marks owner |
| Timetable view vs central timetable | Read published entries | No Student timetable editing path |
| Results view vs Results Management | Read published result | No Student result publication or correction |
| Attendance view vs Attendance Management | Read status and approved request | No direct attendance editing |
| Study Materials vs file storage | Access linked published file | No public file repository |
| Messages vs Announcements | Separate communication types | No hidden or unmoderated channel |

Safety boundary: direct Student-to-Student or Student-to-Staff messaging remains disabled until moderation, reporting, consent, retention and escalation rules are approved.

# 37. STUDENT-SPECIFIC OPEN DECISIONS

| ID | Decision | Status |
| --- | --- | --- |
| CP-02 | Approve Student navigation and Home structure | Approval Pending |
| CP-04 | Approve Student age, consent and account rules | Open Decision |
| CP-05 | Approve Student attendance correction/request workflow | Open Decision |
| CP-06 | Approve assignment drafts, late submissions and replacements | Open Decision |
| CP-09 | Approve Student notification categories and lock-screen privacy | Open Decision |
| CP-10 | Approve offline mode and local-storage behavior | Technical Finalization Pending |
| CP-12 | Approve Student data retention, consent and child-safety requirements | Open Decision |
| CP-13 | Approve Student device, accessibility and performance targets | Technical Finalization Pending |

No Student-specific feature is marked Approved in Version 1.2. The approved Producer Phase provides the shared backend and source-module foundation; Student behavior still requires review.

# 38. NEXT CONSUMER PHASE STEP

Review and approve or revise CP-02 Student navigation and Home structure.

Resolve Student access, consent and age-related decisions under CP-04 and CP-12.

Resolve assignment, attendance, notification and offline behavior under CP-05, CP-06, CP-09 and CP-10.

Consolidate approved Parent and Student decisions into the Consumer Phase baseline.

Proceed to shared consumer workflows, notifications, API contracts and technical handoff after product decisions are stable.

End of Consumer Phase Version 1.2 historical content; Version 1.3 final approval reconciliation and readiness extension continues below

# 39. VERSION 1.3 APPROVAL RECONCILIATION

The user has now confirmed that the documented Consumer Phase proposals and decisions are approved. This approval updates the product baseline; it does not claim that code, infrastructure, API implementation or test execution already exists. Earlier sections retain their historical proposal wording so version history is not overwritten. The current status is governed by this section and the final readiness sections below.

| Approval area | Current status | Verification treatment |
| --- | --- | --- |
| Parent navigation and Home | APPROVED CONSUMER BASELINE | Detailed structure retained and reconciled |
| Student navigation and Home | APPROVED CONSUMER BASELINE | Detailed structure retained and reconciled |
| Parent–student linking | APPROVED PRODUCT BASELINE | Technical identity, verification and safety implementation required |
| Attendance, homework and assignments | APPROVED PRODUCT BASELINE | Source ownership and submission rules retained |
| Timetable, examinations and results | APPROVED PRODUCT BASELINE | Published-data and central-owner rules retained |
| Fees, receipts and approved payment scope | APPROVED PRODUCT BASELINE | Payment-provider and financial controls require engineering finalization |
| Announcements, notifications and communication | APPROVED PRODUCT BASELINE | Moderation, privacy and delivery controls require implementation design |
| Consumer permissions and workflows | APPROVED PRODUCT BASELINE | Server-side enforcement and audit implementation required |
| API, security, privacy and testing requirements | APPROVED REQUIREMENTS BASELINE | Contracts, targets and test execution remain technical work |

Approval interpretation: all product decisions documented in Versions 1.0–1.2 are approved for the Consumer Phase baseline. Any future feature not listed in those versions remains a future proposal until separately approved.

# 40. FINAL CONSUMER PRODUCT BASELINE

| Product area | Final baseline |
| --- | --- |
| Parent experience | Parents can use the mobile application to access authorized linked-student information and approved family services. |
| Student experience | Students can use the mobile application to access their own authorized academic information and approved student actions. |
| Family linkage | Parent access is relationship-scoped and requires controlled identity/link verification. |
| Academic information | Attendance, homework, assignments, study materials, timetable, examinations and results are consumed from authoritative source modules. |
| Financial information | Authorized fee status, transactions and receipts are consumed from Fees & Finance; payment behavior follows secure confirmation rules. |
| Communication | Announcements, notifications and approved communication are audience-controlled and auditable. |
| Record ownership | The mobile application is not an operational source of truth for school records. |
| Security | All protected actions and reads use server-side authorization, account scope and audit requirements. |

# 41. FINALIZED CONSUMER WORKFLOW PRINCIPLES

- Every consumer screen identifies its source module and current publication state.

- A Parent sees only active, verified linked-student contexts.

- A Student sees only the signed-in Student's permitted records.

- Draft, unverified, unpublished or unauthorized records are never shown as final consumer information.

- Consumer submissions link to an authoritative source record and cannot create a parallel workflow.

- Payment success is shown only after backend or provider confirmation.

- Attendance, results, timetable and official profile corrections occur through the owning Producer module.

- Notifications deep-link to source records and do not grant additional access.

- Sensitive account, family-link, payment and communication actions require appropriate re-authentication or workflow approval.

- Every material consumer action has actor, timestamp, account context and audit treatment.

# 42. FINAL DATA OWNERSHIP AND DUPLICATION VERIFICATION

| Data or function | Authoritative owner | Consumer role |
| --- | --- | --- |
| Student profile | Students | Read permitted fields only |
| Parent–student link | Identity/linkage workflow | Request/use active verified link |
| Class and section | Classes & Sections | Read current allocation |
| Attendance | Attendance Management | Read and submit approved requests |
| Homework | Homework Management | Read published items |
| Assignments | Teacher Assignment Workflow | Read and submit approved work |
| Study materials | Teacher workflow and file service | Read published authorized material |
| Timetable | Centralized Timetable Management | Read published entries |
| Examinations | Examination Management | Read published schedules |
| Results | Results Management | Read verified published results |
| Fees and receipts | Fees & Finance | Read linked financial data and use approved payment path |
| Announcements | Announcements | Read published audience content |
| Notifications | Notification service | Read and update own recipient state |
| Messages/requests | Approved communication or approvals workflow | Use only approved channel |

Verification finding: no approved Consumer Phase feature creates a second source of truth for the listed records. Dashboard cards, mobile lists and notifications are views or controlled action surfaces only.

# 43. TECHNICAL FINALIZATION AND DEVELOPMENT HANDOFF

Product documentation is approved. The following engineering deliverables still need to be produced and verified before implementation handoff can be called technically complete:

| Deliverable | Required result | Status |
| --- | --- | --- |
| Consumer API contracts | Versioned endpoints, request/response schemas, pagination, errors and authorization rules. | Technical Finalization Pending |
| Logical and physical data design | Family links, consumer permissions, submissions, notifications, messages and device/session data. | Technical Finalization Pending |
| Authentication and account linking | Verification, consent, recovery, revocation and account lifecycle implementation. | Technical Finalization Pending |
| Payment integration | Provider selection, idempotency, callbacks, confirmation, refunds and reconciliation. | Technical Finalization Pending |
| File and local storage | Upload restrictions, scanning, encryption, retention and offline-data handling. | Technical Finalization Pending |
| Security and privacy verification | Threat review, authorization tests, data leakage tests and privacy review. | Technical Finalization Pending |
| Mobile platform design | Android/iOS support matrix, push notifications, deep links and update strategy. | Technical Finalization Pending |
| Test catalogue | Traceable functional, security, integration, performance and recovery tests. | Technical Finalization Pending |
| Operational readiness | Monitoring, crash reporting, support workflow, backups and incident response. | Technical Finalization Pending |

# 44. FUTURE UPDATES AND EXPECTATIONS

The following roadmap records future expectations without silently adding them to the current approved baseline. Each future item requires impact analysis, duplication audit, security review and explicit approval before implementation.

| Future stage | Expected expansion | Prerequisite |
| --- | --- | --- |
| Near-term | Improved notification preferences, richer report-card presentation, parent acknowledgement and controlled attendance requests. | Current baseline implementation and policy review |
| Near-term | Secure online fee payment, automated receipts, payment reminders and refund status. | Provider/security/finance approval |
| Near-term | Assignment uploads, study-material downloads and richer Teacher feedback. | File-security and retention design |
| Medium-term | Parent–school messaging, support requests, moderation and escalation. | Child-safety, moderation and retention rules |
| Medium-term | Transport, library, events, circulars and digital document services. | New ownership and integration design |
| Medium-term | Multi-language, accessibility improvements and family-level preferences. | UX and accessibility validation |
| Advanced | Consumer analytics, personalized academic insights and carefully governed AI assistance. | Privacy, explainability and school approval |
| Advanced | Offline-first capabilities for selected low-risk views and controlled submissions. | Conflict, encryption and device-risk design |
| Advanced | Additional family roles or multi-school support if the product expands. | Identity, tenant isolation and governance redesign |

Future roadmap rule: a future expectation is not current scope. Before adding one, update the decision register, ownership map, permissions, API contracts, tests and version history.

# 45. FINAL REVIEW AND VERIFICATION AUDIT

| Audit check | Result | Evidence or control |
| --- | --- | --- |
| Producer architecture inherited | Pass | Shared backend, database, technology and role baseline retained |
| Parent and Student scope separated | Pass | Separate navigation, permissions and account context |
| Source ownership checked | Pass | Section 42 ownership map |
| Dashboard duplication checked | Pass | Home cards are summaries/shortcuts only |
| Unpublished data protection checked | Pass | Publication-state rules in workflows and API requirements |
| Parent family isolation checked | Pass | Active verified links and relationship-scoped access |
| Student isolation checked | Pass | Signed-in Student scope and no peer-record access |
| Payment state checked | Pass | Provider/backend confirmation required before success |
| Notification access checked | Pass | Deep links do not grant extra authorization |
| Messaging safety checked | Pass with implementation gate | Moderation, consent and escalation required |
| Future scope separated | Pass | Roadmap is not current baseline |
| Open product decisions reconciled | Pass | User blanket approval recorded in Section 39 |
| Technical implementation readiness | Not yet complete | Engineering contracts and tests still required |

Review conclusion: the Consumer Phase product documentation is complete as an approved planning baseline. Technical development readiness remains dependent on producing and validating the implementation deliverables in Section 43.

# 46. FINAL CONSUMER PHASE COMPLETION STATUS

| Completion dimension | Status |
| --- | --- |
| Consumer product scope | Complete and approved |
| Parent Interface planning | Complete and approved |
| Student Interface planning | Complete and approved |
| Consumer workflows and ownership | Complete and approved |
| Consumer permissions as product policy | Complete and approved baseline |
| Future expectations and roadmap | Documented; future additions require change control |
| API and database implementation specifications | Technical finalization pending |
| Security and privacy implementation verification | Technical finalization pending |
| Testing and acceptance execution | Not yet executed |
| Mobile application development | Not started in this documentation task |

Final product-documentation verdict: Consumer Phase planning is now treated as 100% complete and approved at the product-definition level, based on the user's explicit blanket approval. Implementation readiness is not claimed until the technical deliverables, test execution and release checks are completed.

Core Consumer Phase Principle
ONE PARENT–STUDENT MOBILE APPLICATION
ONE SHARED BACKEND ECOSYSTEM
ONE CENTRALIZED DATABASE
ONE AUTHORITATIVE SOURCE PER RECORD
AUTHORIZED FAMILY AND STUDENT ACCESS
AUDITABLE CONSUMER WORKFLOWS
SECURE AND TRACEABLE FUTURE EXPANSION

End of Consumer Phase Version 1.3 historical content; Version 1.4 implementation-ready Consumer extension continues below

# 47. VERSION 1.4 CONSUMER IMPLEMENTATION BASELINE

This extension converts the approved Parent and Student product baseline into a build-oriented mobile application contract. It preserves source-module ownership and makes consumer reads, submissions, notifications and communication explicit.

| Area | Implementation baseline | Owner |
| --- | --- | --- |
| Mobile application | React Native, Expo and TypeScript for approved Android/iOS targets | Consumer app |
| Identity | Shared backend authentication, account linking, session and device controls | Identity service |
| Data | Authorized read models from Producer source domains | Shared backend |
| Push | Audience-scoped notifications with safe payloads and deep links | Notification service |
| Communication | Conversation and call-request views through unified communication APIs | Communication service |

# 48. CONSUMER SCREEN AND DEEP-LINK CONTRACT

| Screen ID | Audience | Route/deep link | Source | Write capability |
| --- | --- | --- | --- | --- |
| CON-HOME-P | Parent | /parent/home | Consumer aggregation | No direct record write |
| CON-CHILDREN | Parent | /parent/children | Family links | Link request if enabled |
| CON-ATT-P | Parent | /parent/attendance/:studentId | Attendance | Request only if enabled |
| CON-HW-P | Parent | /parent/homework/:studentId | Homework | No by default |
| CON-RESULT-P | Parent | /parent/results/:studentId | Results | No |
| CON-FEE-P | Parent | /parent/fees/:studentId | Fees & Finance | Payment if enabled |
| CON-HOME-S | Student | /student/home | Consumer aggregation | No direct record write |
| CON-CLASS-S | Student | /student/classes | Classes & Sections | No |
| CON-HW-S | Student | /student/homework | Homework | Submission where enabled |
| CON-ASSIGN-S | Student | /student/assignments | Assignment Workflow | Submit/replace by policy |
| CON-MATERIAL-S | Student | /student/materials | File/Teacher workflow | No |
| CON-TT-S | Student | /student/timetable | Centralized Timetable | No |
| CON-RESULT-S | Student | /student/results | Results | No |
| CON-COMM | Parent/Student | /consumer/conversations | Communication service | Message/call request by policy |
| CON-SET | Parent/Student | /consumer/settings | Identity/preferences | Own settings only |

# 49. CONSUMER API AND CLIENT STATE CONTRACT

| Client state | Server authority | Required behavior |
| --- | --- | --- |
| Loading | API request | Show loading state; do not display guessed values |
| Fresh | Successful response with timestamp | Render data and source context |
| Stale | Client cache age policy | Show refresh context and restrict sensitive actions |
| Offline | Device/network state | Show safe cached views; queue only approved operations |
| Conflict | Server version/idempotency result | Ask for refresh; never silently overwrite |
| Unauthorized | Backend permission result | Hide details and offer safe navigation |
| Published state | Source workflow | Only published/authorized records appear |

All client writes use idempotency keys, source-record references, account scope and server-confirmed result states.

# 50. CONSUMER COMMUNICATION INTEGRATION

The mobile app consumes the unified communication server described in the Shared Backend Technical Specification. The client never connects directly to chat storage or media infrastructure.

| Capability | Parent | Student | Default rule |
| --- | --- | --- | --- |
| View conversation | Authorized linked conversation | Own authorized conversation | Participant check |
| Send text message | Approved school channel | Approved channel only | Moderation and rate limits |
| Attach file | If approved | If approved | Scan, size/type policy |
| Request call | Allowed through approved route | Open policy | Staff availability and consent |
| Join call | Authorized participant | Authorized participant | Short-lived call token |
| Report/block | Allowed where enabled | Allowed where enabled | Safety workflow |

# 51. CONSUMER SECURITY AND DEVICE RELEASE GATES

- No sensitive content is placed in push notification previews unless the privacy policy allows it.

- Local protected data is encrypted or minimized; logout and revocation clear protected caches.

- Deep links re-check authorization and do not bypass login or audience rules.

- File downloads use short-lived authorized URLs and do not become public links.

- Screen capture, copy, export and sharing behavior is reviewed for sensitive screens.

- App versions, backend compatibility and forced-upgrade behavior are defined before release.

- Crash and analytics events are minimized and do not collect unnecessary student or family content.

# 52. CONSUMER ACCEPTANCE GATES

- Parent and Student can authenticate and see only their permitted contexts.

- Family linking cannot expose unrelated student records.

- Published-state rules prevent draft or unverified records from appearing.

- Homework and assignment submissions link to the correct source record and cannot duplicate on retry.

- Timetable, attendance, results and fees remain read or action scoped according to policy.

- Push notifications and deep links preserve authorization and privacy.

- Chat and call requests use participant, moderation, rate-limit and audit controls.

- Offline, stale, conflict, error and recovery states are tested.

- Supported Android/iOS devices pass functional, security and performance acceptance.

# 53. CONSUMER IMPLEMENTATION HANDOFF STATUS

Consumer product decisions are approved and the client contract is complete for development handoff. Engineering must still implement and execute the API, mobile, security, device and communication test deliverables.

Document End - Consumer Phase Version 1.4
