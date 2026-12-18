# Architecture Decision Records

## Format

Each ADR records context, decision, alternatives, and consequences.

## ADR-001: Preserve the Existing MERN Stack

**Status:** Accepted

**Context**

The repository is a React/Vite/Tailwind frontend with Express/Mongoose/MongoDB
and installed Cloudinary/Stripe integrations.

**Decision**

Preserve this stack for the portfolio MVP and improve boundaries incrementally.

**Alternatives**

- Rewrite in Next.js.
- Migrate to NestJS or a microservice architecture.
- Replace MongoDB with PostgreSQL.

**Consequences**

- Lower migration risk and faster incremental delivery.
- MongoDB relationship integrity requires explicit canonical models and indexes.
- React Context can remain until server-state complexity justifies React Query.

## ADR-002: Use Enrollment as Canonical Course Access

**Status:** Accepted

**Context**

Enrollment appears in StudentCourses, Course.students, Order, and progress
records.

**Decision**

Add an Enrollment entity as the access source of truth.

**Alternatives**

- Continue deriving access from StudentCourses.
- Continue embedding students in Course.
- Trust confirmed Order records for every access check.

**Consequences**

- Migration and reconciliation are required.
- Free and paid enrollment can share access semantics.
- Course and progress reporting become more consistent.

## ADR-003: Keep Authorization in the Backend

**Status:** Accepted

**Context**

Frontend route guards provide navigation but do not protect APIs.

**Decision**

Use authentication, role/permission, ownership, and enrollment middleware on
every protected backend operation.

**Alternatives**

- Trust route guards alone.
- Hardcode role branches in every controller.
- Build frontend permissions into API calls.

**Consequences**

- More middleware but stronger security.
- Resource-specific authorization remains explicit.

## ADR-004: Keep Cloudinary Initially

**Status:** Accepted

**Context**

Cloudinary is already integrated for image/video upload and delivery.

**Decision**

Keep Cloudinary, add signed uploads and entitlement, and avoid provider migration
without a proven requirement.

**Alternatives**

- Local server storage.
- AWS S3/CloudFront.
- Azure Blob/Media Services.

**Consequences**

- Less operational setup for the MVP.
- Private paid lesson delivery needs provider-specific signed URL work.
- Assignment document storage may need a separate private provider abstraction.

## ADR-005: Add Background Jobs Only for Long or Retryable Work

**Status:** Accepted

**Context**

Email, certificates, AI indexing, and video processing are asynchronous but
not required for the initial request path.

**Decision**

Start with no queue for synchronous MVP operations. Add a queue and Redis only
when job retries, scheduling, or worker scaling are required.

**Alternatives**

- Add BullMQ immediately.
- Run all jobs inside Express controllers.
- Use serverless functions for each operation.

**Consequences**

- Lower initial complexity.
- Email and certificate reliability require later worker infrastructure. Phase 4
  certificates remain synchronous HTML/printable credentials; no PDF queue or
  Redis worker was added because current volume does not justify it.

## ADR-006: AI Must Use Server-Side Provider Adapters

**Status:** Accepted

**Context**

The repository has no AI integration and must protect provider credentials.

**Decision**

Keep all provider calls, prompts, embeddings, and usage limits in the server.
Generate AI drafts for human review.

**Alternatives**

- Call providers directly from React.
- Hardcode provider SDK calls in controllers.
- Fully automate quiz/grade publication.

**Consequences**

- Provider migration is isolated.
- AI feature work can add usage and audit entities.
- Core LMS remains functional during provider outages.

## ADR-007: Start with Deterministic Search and Recommendations

**Status:** Accepted

**Context**

Course and learning data volume is initially small.

**Decision**

Use MongoDB text/filter search and rule-based recommendations before ML or
semantic vector search.

**Alternatives**

- Immediate vector database.
- External recommendation SaaS.
- LLM-generated recommendations for every request.

**Consequences**

- Lower cost and operational complexity.
- Semantic search and learning embeddings can follow when justified.

## ADR-008: Prefer Incremental Module/Lesson Migration

**Status:** Accepted

**Context**

The current flat curriculum field is embedded in Course.

**Decision**

Add Module/Lesson APIs and migrate data while temporarily supporting legacy
curriculum reads.

**Alternatives**

- Big-bang rewrite.
- Continue using flat curriculum indefinitely.
- Store all content in a provider metadata field.

**Consequences**

- Migration and dual compatibility are required.
- Module/lesson features become more scalable and testable.

## ADR-009: Store Assessment History as Dedicated Records

**Status:** Accepted

**Context**

The original Assignment and Quiz documents embedded mutable submission/attempt
arrays. Resubmission history, queryable instructor inboxes, and unique attempt
identity require independently addressable records.

**Decision**

Use `Submission` and `QuizAttempt` collections with unique compound indexes on
the parent, student, and attempt number. Retain the embedded arrays until the
idempotent backfill and reconciliation have been run.

**Alternatives**

- Continue overwriting one embedded submission per student.
- Keep all history embedded indefinitely.
- Replace MongoDB with a relational database.

**Consequences**

- Attempt history and queries are explicit and independently addressable.
- Deployments must back up, run, and reconcile the assessment-history migration.
- Legacy file URLs are preserved as legacy metadata and are not made private by
  migration.

## ADR-010: Keep Assignment Documents Private Through Existing Cloudinary

**Status:** Accepted; provider verification pending

**Context**

Students and instructors need downloadable assignment files, but permanent
public links would bypass enrollment and course-owner checks.

**Decision**

Upload allowed assignment documents as authenticated Cloudinary raw assets.
Persist only provider metadata and issue short-lived private download URLs after
the API verifies enrollment or course ownership.

**Alternatives**

- Store arbitrary client-provided URLs.
- Save files on the Express application filesystem.
- Add S3 or another storage provider during this phase.

**Consequences**

- Existing Cloudinary credentials and SDK are reused without a dependency.
- Provider access-mode and URL-expiration behavior must be verified in a
  sandbox account before production.
- Legacy public `fileUrl` values remain a separate migration/security concern.

## ADR-011: Moderate With Explicit State Machines and Auditable Events

**Status:** Accepted (Phase 3 implemented; runtime verification pending)

**Context**

Phase 3 requires admin control, course moderation, review/community moderation, and notification delivery without breaking core LMS flows.

**Decision**

- Use explicit course moderation transitions (`draft`, `in_review`, `changes_requested`, `published`, `archived`) with server-side validation, stored reason/actor, and AuditEvent records.
- Keep reviews unique per student/course and moderation-capable (`visible`, `reported`, `hidden`, `rejected`); aggregate ratings from visible Review records.
- Implement community as async course discussion threads/messages with enrollment/owner access checks and moderation/report states.
- Deliver in-app notifications as the primary channel; send email through an opt-out-aware provider adapter as best-effort (failures logged, never failing core actions).
- Use a small deduped in-process due-soon notifier only as a lightweight background check.

**Alternatives**

- Keep simple publish booleans.
- Add WebSockets/live chat.
- Add a full queue/worker stack for emails.

**Consequences**

- Moderation and admin actions are traceable and reversible through explicit states.
- Email/notification delivery is resilient but still needs real provider integration tests.
- The in-process notifier is best-effort; multi-instance deployments should move it to a shared scheduler/worker later.

## ADR-012: Derive Analytics From Canonical Records and Minimize Public Verification

**Status:** Accepted (Phase 4 implemented)

**Context**

Embedded `Course.students` arrays and legacy progress documents cannot be trusted
as the source of truth after canonical enrollment/payment migration. Certificate
verification is public, while submissions, grades, and learner identity are
private.

**Decision**

- Derive all analytics from `Enrollment`, confirmed `Order`, `LessonProgress`,
  `Submission`, `QuizAttempt`, `Course`, and `Notification` records.
- Interpret date-only range inputs in UTC, include the full end day, bound the
  range to 366 days, and paginate list responses.
- Define an active learner as a distinct user with a canonical enrollment,
  lesson-progress update, submitted assignment, or submitted quiz event in the
  requested range. Match funnel starts to the specific enrollment's progress.
- Scope student data by JWT identity and instructor/admin course aggregates by
  owned `Course.instructorId`; never accept a client-supplied user or course list
  as authority.
- Issue one immutable `Certificate` per canonical enrollment only after all
  canonical lessons and assessments pass.
- Expose only verification ID, validity, course title snapshot, issue date, and
  template version from the public verification endpoint.
- Deliver certificates as printable HTML; defer PDF generation to a queue until
  volume or delivery requirements justify it.

**Alternatives**

- Sum `Course.students` and legacy `CourseProgress` records.
- Accept `userId`/`courseId` filters from the client for private analytics.
- Return certificate evidence or user identity from the public verifier.
- Add a PDF worker in Phase 4.

**Consequences**

- Dashboard metrics reconcile to canonical database records.
- A certificate is immutable after issue; only revocation status may change.
- Public verification cannot disclose private learner details.
- Very large date ranges and list responses are rejected or bounded.
