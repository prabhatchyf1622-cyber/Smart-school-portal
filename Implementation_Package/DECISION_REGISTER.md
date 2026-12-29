# Exhibition Deployment Decision Register

## D-EXH-001 — Full-feature exhibition deployment

**Status:** Approved by the user

The public exhibition deployment will represent the complete Smart School Administrative System. It is not a reduced mockup, read-only presentation, screenshot collection, or feature-limited prototype.

## D-EXH-002 — No specific institutional registration

**Status:** Approved by the user

The deployment will not be registered for or operated by a specific school, institution, or organization. The deployment identity will be a neutral demonstration identity.

## D-EXH-003 — Seeded data plus real management workflows

**Status:** Approved by the user

The system will start with already-generated fictional school data so that every screen can be demonstrated immediately. The system will also retain the complete approved options to add and manage students, teachers, guardians, staff, roles, classes, sections, subjects, academic sessions, and other records.

Fictional data means safe demonstration data, not permanently fixed data and not a reason to remove CRUD, approval, validation, lifecycle, or audit workflows.

## D-EXH-004 — Resettable demonstration state

**Status:** Approved design for implementation

The demo deployment will provide a protected reset operation that restores the seeded dataset. Resetting data must not change the schema, permissions, feature set, or management options.

## D-EXH-005 — No scope compromise

**Status:** Approved by the user

The approved Producer Phase, Consumer Phase, and Shared Backend/Database/Unified Communication Server handoff documents remain the source of truth. The exhibition deployment may change hosting and data policy, but it must not remove approved features, security controls, role/action permissions, database entities, chat requirements, validation, audit, backup, or acceptance criteria.

## Decision impact

The deployment package must include both:

1. an immediately usable seeded demonstration state; and
2. the complete real workflows needed to create and manage the system from an initially empty or newly configured school dataset.

Any future simplification that removes those workflows requires a new explicit decision and must not be introduced silently.
