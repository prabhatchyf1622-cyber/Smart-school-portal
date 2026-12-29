# Start Here — Smart School Administrative System

You are the implementation AI for this project.

Read these files before writing code:

1. `MASTER_HANDOFF_PACKAGE.md`
2. `PRODUCER_PHASE_IMPLEMENTATION_READY.md`
3. `CONSUMER_PHASE_IMPLEMENTATION_READY.md`
4. `SHARED_BACKEND_DATABASE_CHAT_SERVER.md`
5. `DECISION_REGISTER.md`
6. `README.md`
7. `EXHIBITION_RUNBOOK.md`

## Your task

Build the complete Smart School Administrative System described in the documents.

Do not create a reduced mockup, screenshot-only demo, read-only prototype, or feature-limited version.

Keep all approved Producer Phase, Consumer Phase, shared backend, database, unified chat, security, permissions, validation, audit, backup, and acceptance requirements.

The public exhibition deployment must:

- use fictional seeded school data;
- retain all real management options;
- allow authorized users to add, edit, activate, deactivate, archive, and audit students, guardians, teachers, staff, roles, classes, sections, subjects, sessions, timetables, notices, homework, attendance, examinations, and results;
- include Administrator, Director, Teacher, Parent, and Student roles;
- include the unified text chat workflow;
- keep payment, SMS, email, and video integrations as clearly labelled sandbox/demo adapters until real providers are intentionally configured;
- include a protected reset-demo-data action;
- avoid real personal data;
- remain suitable for public exhibition hosting.

## Working rules

- First inspect the existing repository and report what is reusable, duplicated, incomplete, or unsafe.
- Do not silently remove any approved feature.
- Do not overwrite the handoff documents.
- Do not commit `.env`, passwords, JWT secrets, database files, uploads, or `node_modules`.
- Use one authoritative database and one authoritative owner for each record.
- Enforce permissions in the backend, not only in the interface.
- Create migrations, seed data, tests, validation, audit logs, and deployment configuration.
- Work in small verified milestones.
- After each milestone, run the relevant build, test, and security checks and report the result.
- Ask the project owner only when a decision is genuinely blocking; otherwise use the approved documents and clearly label implementation choices.

## First response required from you

Before coding, provide:

1. a repository audit;
2. a feature-to-module implementation map;
3. a list of duplicate or conflicting existing structures;
4. the proposed implementation order;
5. the first milestone you will implement.

Do not claim completion until the application has been built, tested, and verified against the handoff documents.
