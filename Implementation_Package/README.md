# Smart School Administrative System
## Zero-Cost Exhibition Deployment Package

Status: deployment preparation package

This package is for a 7–15 day school technology exhibition demonstration. It does not replace the approved implementation-ready handoff documents and does not remove any approved feature, security requirement, database design, communication-server requirement, or future-production requirement.

## Target outcome

The complete system is available through a public HTTPS URL so it can be opened on:

- the presenter’s laptop;
- teachers’ phones;
- other demonstration devices.

The demonstration system is not registered to, operated for, or populated by a real school or organization. It starts with seeded fictional data and controlled demo accounts, but it remains a complete working system: authorised users can add, edit, view, activate, deactivate, and manage students, guardians, teachers, staff, roles, classes, sections, and other records through the same workflows planned for a real deployment.

## Recommended free deployment shape

```text
Browser / phone
        |
        v
Public frontend URL
        |
        v
Hosted backend API + WebSocket chat server
        |
        v
Hosted PostgreSQL database
```

The implementation remains aligned with the approved handoff architecture. The exhibition profile changes only operational data policy and hosting assumptions:

- frontend: free static hosting;
- backend: free web-service hosting;
- database: free PostgreSQL tier;
- chat: the same backend WebSocket service;
- files: synthetic or temporary demonstration files only;
- payments, SMS, email, and video: sandbox/demo adapters unless a real provider is deliberately added later.

## No-cost assumptions

The target is ₹0 for the exhibition period. This assumes:

- a free provider subdomain is acceptable;
- no custom domain is purchased;
- no paid hosting upgrade is selected;
- no real SMS, WhatsApp, email, payment, or paid video service is used;
- traffic stays within free-tier limits;
- only fictional demonstration data is stored.

Free hosting is not the same as an always-on commercial production service. For example, Render documents that free web services can sleep after inactivity and that their local filesystem is temporary; Supabase documents that free projects can pause after low activity. These behaviors are acceptable for an exhibition demo but must be shown in the runbook and tested before the event.

Official references:

- [Render free deployment limits](https://render.com/docs/free)
- [Supabase free-project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)

## Data and privacy policy

The exhibition deployment must:

1. Use fictional school, student, parent, teacher, and administrator records as the initial seeded dataset.
2. Disable public self-registration.
3. Never accept real student or parent identity documents.
4. Never store real phone numbers, addresses, marks, payment details, or private messages.
5. Include a visible “Demonstration Data Only” notice.
6. Include a protected “Reset Demo Data” action.
7. Keep administrator credentials separate from the repository.
8. Avoid committing `.env`, database files, uploaded files, or `node_modules` to Git.
9. Keep audit logging and role enforcement enabled even in demo mode.
10. Treat all demo accounts as disposable.

## Full feature policy

The following are not removed from the implementation. The exhibition profile is not a read-only mockup and does not replace real workflows with screenshots or hard-coded pages:

- producer/admin website;
- consumer/parent-student experience;
- teacher workflows;
- academic management;
- attendance;
- homework and assignments;
- examinations and results;
- timetable;
- notices and notifications;
- fees and receipt demonstration;
- unified text communication;
- call-session and WebRTC signaling contracts;
- roles, permissions, school isolation, validation, audit, security, backup, and recovery requirements.

Seeded data is only the starting state. The following management actions must remain available wherever they are part of the approved role/action matrix:

- add and manage teachers and staff;
- add and manage students and guardians;
- assign roles and permissions through the approved controls;
- create classes, sections, subjects, academic sessions, and timetable records;
- publish notices, homework, attendance, examinations, results, and other records;
- edit, deactivate, archive, and audit records according to the approved lifecycle rules.

The demonstration data can be reset to its original seeded state, but reset must not remove the underlying management features.

Where a real external provider would require payment or organization credentials, the system uses a clear sandbox adapter. The screen must label simulated transactions or notifications as demonstration actions; it must not pretend that money was transferred or that an external message was delivered.

## Demonstration accounts

The seeded demo environment should provide at least:

| Account | Demonstration purpose |
|---|---|
| Director | institution-wide dashboard and approvals |
| Administrator | operational management and communication |
| Teacher | attendance, homework, class workflows |
| Parent | child progress, notices, doubts, chat |
| Student | timetable, homework, results, notices |

Credentials must be displayed only in a local/private presenter guide or a protected demo screen, never in public source code.

## Required acceptance checks before the exhibition

- Open the public URL from a laptop and two phones.
- Confirm that the first request after inactivity is handled gracefully.
- Sign in as each demo role.
- Confirm that each role sees only its permitted actions.
- Demonstrate an attendance update, homework submission, result view, notice, and chat message.
- Demonstrate the reset action and confirm that seeded data returns.
- Confirm that no real personal data exists.
- Confirm that the WebSocket chat server reconnects after a short network interruption.
- Confirm that the application displays a clear maintenance or wake-up message if a free service is sleeping.
- Keep an offline/local backup for the exhibition in case the internet or free provider is unavailable.

## What still requires the user

The package can be prepared locally without payment. A public deployment still requires the user to create or authorize free accounts with the selected hosting providers and connect the source repository. No one should share passwords or secret keys in chat. After those accounts are ready, deployment credentials can be entered locally through environment settings.

## Completion meaning

This exhibition package is complete when the hosted URL, seeded demo accounts, full feature routes, reset behavior, and local fallback have all passed the acceptance checks above. It is not a claim that the system is suitable for a real school until the separate production security, privacy, backup, compliance, and paid-infrastructure review is completed.
