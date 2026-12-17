# LMS Implementation Prompts

This file converts the repository's documentation into an ordered set of
implementation prompts for AI coding agents. Each prompt is intended to be
used with the repository open in the workspace.

Before implementing any phase, the coding agent must read:

- `docs/IMPLEMENTATION.md`
- `docs/missing.md`
- `docs/project-overview.md`
- `docs/architecture.md`
- `docs/database-design.md`
- `docs/api-audit.md`
- `docs/feature-roadmap.md`
- `docs/implementation-status.md`
- `docs/security-audit.md`
- `docs/testing-strategy.md`
- `docs/decisions.md`
- `docs/implementation-guide.md`
- `docs/ai-integration.md`
- `docs/feature-architecture.md`

The agent must not assume a feature is complete merely because a UI mock,
model, route, or backend method exists. It must trace frontend, API,
controller/service, database, response, and frontend state changes. It must
preserve existing working technologies unless the phase instructions give a
strong reason to change them.

Do not mark a feature complete until implementation, automated tests, build
validation, and required runtime verification are complete.

## Phase 0: Security and Baseline Correctness

### AI Implementation Prompt

```text
Act as a Principal Software Engineer and implement Phase 0 of the LMS
described in docs/feature-roadmap.md.

Before changing code, read and follow:
- docs/IMPLEMENTATION.md
- docs/feature-roadmap.md
- docs/implementation-status.md
- docs/missing.md
- docs/security-audit.md
- docs/api-audit.md
- docs/architecture.md
- docs/implementation-guide.md
- docs/testing-strategy.md
- docs/decisions.md

Implement the Phase 0 objectives for LMS-01, LMS-02, LMS-13, and LMS-16:
environment/startup safety, consistent authentication and authorization,
protected-route correctness, API validation/error conventions, and
authentication testing.

Specifically investigate and improve:

1. Environment configuration
   - Validate MONGO_URI, PORT, JWT_SECRET, CLIENT_URL, and required provider
     variables without exposing secrets.
   - Remove unsafe JWT fallback behavior outside a clearly isolated development
     environment.
   - Update server/.env.example and all setup instructions that are inconsistent
     with actual variable names.
   - Fail fast during production startup when required configuration is missing.

2. Authentication
   - Review server/controllers/auth-controller/index.js,
     server/routes/auth-routes/index.js,
     server/middleware/auth-middleware.js,
     server/models/User.js,
     client/src/context/auth-context/index.jsx,
     and client/src/pages/auth/index.jsx.
   - Enforce normalized, validated email registration.
   - Add a real password policy.
   - Prevent public registration from assigning admin.
   - Enforce active account status consistently.
   - Keep JWT claims minimal and do not expose password hashes.
   - Remove debug console logging of authentication data.
   - Add registration/login loading, success, and failure states in the frontend.

3. RBAC and authorization
   - Apply authenticate middleware to every protected Express route.
   - Apply role or permission middleware to instructor, admin, order,
     progress, media, and learning mutations.
   - Use req.user._id as the authority for student identity.
   - Remove or prohibit client-supplied userId values as an authorization source.
   - Add resource-specific ownership checks for courses and media.
   - Add enrollment checks for learning and progress endpoints.
   - Keep frontend RouteGuard as UX only; backend enforcement is mandatory.

4. API conventions
   - Introduce one stable success response convention and one stable error
     response convention documented in docs/api-audit.md.
   - Add centralized 404 and error middleware.
   - Map validation, authentication, authorization, conflict, not-found,
     rate-limit, and unexpected server errors to correct HTTP statuses.
   - Never return raw database/provider stack traces.
   - Do not use generic success-shaped responses for failures.

5. Security baseline
   - Add request validation and ObjectId validation to protected mutations.
   - Add CORS restrictions for the configured frontend origin.
   - Add basic login/reset rate limiting or an implementation-compatible
     equivalent.
   - Protect refresh/account-sensitive operations.
   - Add structured request correlation and sanitized logging.

6. Testing
   - Add focused unit tests for JWT middleware and authorization middleware.
   - Add API integration tests for registration, login, check-auth, route
     permissions, account status, owner access, and unauthorized resource access.
   - Export the Express app separately from app.listen for test isolation.
   - Preserve the existing Node test runner if no stronger test setup is needed.

Acceptance criteria:
- Missing or invalid bearer tokens return 401.
- Wrong-role and wrong-resource requests return 403.
- Public registration cannot create an admin.
- Disabled accounts cannot authenticate or access sensitive routes.
- No protected route trusts a client-supplied userId for identity.
- Environment validation blocks unsafe production startup.
- API errors have stable status, code, message, and optional field details.
- npm test passes.
- npm run build passes for the frontend.
- Implementation status and relevant audit/API/security documents are updated.
- After completing implemention of Phase 0, guide me to manually test the changes you made so i can verify it's working.

Do not implement Phase 1 features in this phase.
Do not introduce dependencies until a specific missing dependency is needed.
Before finishing, list every file changed and every runtime/provider check that
could not be verified locally.
```

## Phase 1: Canonical Enrollment and Course Delivery

### AI Implementation Prompt

```text
Act as a Principal Database Architect and Full-Stack Engineer and implement
Phase 1 for LMS-04, LMS-05, LMS-06, and LMS-07.

Read before implementation:
- docs/feature-roadmap.md
- docs/database-design.md
- docs/architecture.md
- docs/missing.md
- docs/api-audit.md
- docs/security-audit.md
- docs/testing-strategy.md
- docs/implementation-status.md
- docs/implementation-guide.md
- docs/feature-architecture.md
- docs/decisions.md

This phase must make course access and enrollment consistent across the
frontend, API, database, media delivery, and progress workflow.

1. Canonical Enrollment
   - Design and implement an Enrollment model according to
     docs/database-design.md.
   - Enrollment should own user, course, status, source, purchase date, and
     relevant access state.
   - Add a unique `(userId, courseId)` constraint.
   - Stop treating StudentCourses.courses and Course.students as independent
     sources of truth.
   - Provide migration/backfill logic for confirmed existing Orders and existing
     student course arrays.
   - Do not destructively remove legacy fields until dual reads and reconciliation
     are verified.

2. Course and catalog
   - Add or replace the course publication status with a validated status workflow
     or a migration-safe published field.
   - Public catalog routes must return only published courses.
   - Add server-side pagination, stable sorting, text search, and allowlisted
     filters.
   - Public course details must not expose draft courses.
   - Owner/admin preview behavior must remain server-authorized.
   - Review Course and instructor controller files in server/models/Course.js,
     server/controllers/instructor-controller/course-controller.js,
     server/controllers/student-controller/course-controller.js,
     and the course-related student/instructor frontend pages.

3. Course structure
   - Introduce Module and Lesson boundaries incrementally as documented in
     docs/database-design.md.
   - Preserve compatibility with the existing embedded curriculum during
     migration.
   - Store lesson order, lesson type, preview flag, video metadata, and resources.
   - Add add/edit/list APIs and frontend curriculum controls.
   - Do not duplicate the same module/lesson state in multiple models.

4. Enrollment workflow
   - Implement a server-owned enrollment service.
   - Create free-course enrollment using course and JWT identity server-side.
   - Prevent duplicate paid/free enrollment.
   - Load course price and owner from the database in payment creation.
   - Remove course title, price, owner, and payment status values supplied by the
     client from authority.
   - Verify PayPal payment status and amount before confirming an Order.
   - Make payment capture idempotent so replay cannot create duplicate enrollment.
   - Update canonical Enrollment after confirmed capture.

5. Media and video
   - Review Cloudinary configuration and Multer media routes.
   - Add server-side signed/direct upload or provider-specific signed upload logic.
   - Validate MIME type, size, provider result, owner, and course association.
   - Clean temporary Multer files on success and failure.
   - Store provider public ID, status, duration, and output metadata.
   - Prevent paid lesson URLs from being assumed publicly available.
   - Generate expiring playback URLs or implement the provider's equivalent
     entitlement mechanism for enrolled users.
   - Explicitly mark preview lessons and expose only those preview URLs publicly.
   - Review client/src/components/video-player/index.jsx and the player page.

6. Progress and resume
   - Add canonical LessonProgress and/or enrollment-owned progress.
   - Persist playback position per lesson/enrollment.
   - Add current lesson, completed lesson, completion time, and reset semantics.
   - Mark completion only with an explicit server rule or user action.
   - Add next/previous and lesson-selection behavior in the frontend.
   - Add a continue-learning dashboard derived from canonical enrollment/progress.

7. Student UX
   - Add published catalog loading, empty, failure, pagination, and filter states.
   - Add clear purchase/enrollment success and failure states.
   - Add student dashboard continue-learning, in-progress, and completed sections.
   - Prevent navigation to lesson content when enrollment is absent.

Testing requirements:
- Test unique enrollment and replay capture.
- Test free/paid enrollment.
- Test draft/published catalog visibility.
- Test owner/admin course preview and update.
- Test uploaded asset ownership and deletion.
- Test paid preview/non-preview media entitlement.
- Test progress resume and completion.
- Test another student's enrollment/progress/media access is denied.
- Add provider mocks for Cloudinary and PayPal in automated tests.

Acceptance criteria:
- A course is represented once in enrollment access.
- Only published courses appear in public catalog APIs.
- Non-enrolled users cannot access paid lesson media or progress mutations.
- Free enrollment and confirmed paid enrollment produce exactly one canonical
  enrollment.
- Duplicate PayPal capture does not duplicate enrollment or course students.
- Playback position is persisted and lesson completion is server-authorized.
- Existing curriculum data remains readable during and after migration.
- Frontend build and backend tests pass.
- Update docs/database-design.md, docs/api-audit.md,
  docs/implementation-status.md, docs/security-audit.md, and
  docs/feature-roadmap.md with implementation evidence.

Do not add AI features or live classes in this phase.
Do not rewrite the MERN or provider stack without documented migration
approval.
```

## Phase 2: Instructor Course Work and Assessments

### AI Implementation Prompt

```text
Act as a Senior Full-Stack Engineer and QA Engineer and implement
Phase 2 for LMS-04, LMS-08, and LMS-09.

Read:
- docs/feature-roadmap.md
- docs/feature-architecture.md
- docs/database-design.md
- docs/api-audit.md
- docs/security-audit.md
- docs/testing-strategy.md
- docs/implementation-status.md
- docs/implementation-guide.md
- docs/architecture.md

Implement complete instructor course authoring and assessment workflows.

1. Course authoring
   - Complete module/lesson editing where not already done.
   - Add validated title, category, level, language, subtitle, description,
     pricing/free status, objectives, image, welcome message, and publishing.
   - Add draft/save/publish/archive state transitions.
   - Prevent paid course data from being changed without authorization.
   - Add loading, empty, validation, success, and failure states.
   - Remove non-functional delete/edit actions or connect them to real APIs.
   - Add course-level analytics and student-enrollment overview.

2. Assignment model and APIs
   - Complete Assignment and Submission entities according to
     docs/database-design.md.
   - Support title, instructions, due date, maximum score, text submission,
     private file attachment, resubmission/attempt history, score, feedback,
     and graded timestamp.
   - Add authenticated student/instructor routes.
   - Verify enrollment for submissions.
   - Verify course ownership for grading.
   - Enforce submission deadlines and resubmission rules server-side.
   - Prevent students from changing another student's submission.
   - Sanitize filenames and validate file size/type.

3. Quiz model and APIs
   - Complete Quiz and QuizAttempt entities.
   - Support question content, multiple-choice options, correct answer,
     point values, question order, pass settings, time limit, attempt limit,
     and release policy.
   - Support at least multiple-choice and true/false question types. Add only
     other types if the current database/API design can support them cleanly.
   - Calculate result and maximum score server-side.
   - Never accept a client-provided score.
   - Never expose correct answers to quiz-takers before the defined release policy.
   - Enforce enrollment, attempt count, server timing, and answer completeness.
   - Preserve attempt history.

4. Instructor UI
   - Build assignment creation/editing and submission inbox views.
   - Build quiz authoring and attempt review views.
   - Build grading input, feedback, score limits, and submission status.
   - Show student performance, overdue work, and progress where the model permits.

5. Student UI
   - Build assignment detail, deadline, submission, resubmission, and grade views.
   - Build quiz instructions, timer, answer submission, result, and unavailable
     states.
   - Use no optimistic state that falsely indicates saved submission or grade.

Testing:
- Instructor owner/non-owner/create/edit/grade tests.
- Student enrolled/non-enrolled submission tests.
- Duplicate submission and resubmission tests.
- Score boundaries and invalid feedback tests.
- Quiz wrong question count, attempt limit, time limit, and answer manipulation.
- Correct-answer leakage tests.
- Deadline and timezone edge cases.

Acceptance criteria:
- Only course owner/admin can create, edit, or grade course assessments.
- Enrolled students can submit but cannot alter ownership or score.
- Attempts/submissions are retained and authoritatively accessible.
- Quiz scoring is recalculated server-side.
- Assignment deadlines and resubmissions follow explicit course rules.
- Instructor and student workflows have complete loading/error/empty states.
- Relevant docs and implementation status are updated.

Do not implement community moderation or certificates in this phase.
```

## Phase 3: Administration, Community, and Notifications

### AI Implementation Prompt

```text
Act as a Full-Stack Engineer and Platform Architect and implement
Phase 3 for LMS-03, LMS-10, and LMS-11.

Read:
- docs/feature-roadmap.md
- docs/feature-architecture.md
- docs/database-design.md
- docs/api-audit.md
- docs/security-audit.md
- docs/testing-strategy.md
- docs/implementation-status.md
- docs/implementation-guide.md
- docs/architecture.md
- docs/decisions.md

Implement administration, moderated reviews/community, and notification
delivery.

1. Admin management
   - Complete the admin dashboard backed by server aggregations.
   - Add paginated user search/filter/sort.
   - Add safe role changes and account disable/enable.
   - Prevent disabling the last admin or promoting/demoting outside the allowlist
     if not explicitly approved.
   - Add instructor management and verification status if the data model supports
     it cleanly.
   - Add category management with no duplicate or unsafe category writes.
   - Add enrollment management only when canonical Enrollment exists.

2. Course moderation
   - Replace simple publish booleans with draft/in-review/changes-requested/
     published/archived transitions or an equivalent documented state machine.
   - Add admin approval/rejection/request-change endpoints.
   - Store review reason and actor.
   - Create AuditEvent records for role, status, publish, and moderation changes.
   - Add moderation queue UI and course detail/preview UI.

3. Reviews
   - Complete unique course/student review behavior.
   - Verify enrollment or course completion according to the documented policy.
   - Calculate aggregate rating from Review records.
   - Add report/hidden/rejected moderation states.
   - Add admin review moderation.
   - Prevent duplicate and unauthorized reviews.

4. Community
   - Implement only asynchronous course questions and answers/discussions
     unless live functionality is a documented product requirement.
   - Define thread, message, author, course, status, report, and moderation fields.
   - Prevent cross-course access.
   - Add student/instructor communication with notifications.
   - Do not add WebSockets or live chat unless a later separate implementation
     explicitly requires them.

5. Notifications
   - Complete the Notification model with user, title, message, type, read state,
     link, source, and timestamp.
   - Add notification list, unread count, and mark-read API/UI.
   - Create events for enrollment, assignment created, due soon, submission
     graded, course published, course moderation, and account status changes.
   - Add in-app notifications first.
   - Add email notifications only through a provider adapter and opt-out-aware
     templates.
   - Add background jobs for deadline and email delivery only if justified.
   - Failed email delivery must not fail the underlying LMS action.

Testing:
- Admin self/status protection.
- Role/status audit.
- Course transition authorization.
- Review ownership/duplicate/report/moderation.
- Thread ownership and cross-course access.
- Notification ownership/read behavior.
- Email/provider timeout and retry behavior.

Acceptance criteria:
- Admin actions are audited and authorized.
- Course moderation uses explicit valid transitions.
- A student can write at most one review according to policy.
- Reviews and discussions are moderation-capable.
- Users can only read own notifications.
- Notification failure does not break enrollment, grading, or publishing.
- Admin, instructor, and student interfaces show loading/error/empty states.
- Relevant docs/status are updated.

Do not implement certificates or AI in this phase.
```

## Phase 4: Certificates and Learning Analytics

### AI Implementation Prompt

```text
Act as a Data and Full-Stack Engineer and implement Phase 4 for LMS-12
and LMS-14.

Read:
- docs/feature-roadmap.md
- docs/database-design.md
- docs/feature-architecture.md
- docs/api-audit.md
- docs/security-audit.md
- docs/testing-strategy.md
- docs/implementation-status.md
- docs/implementation-guide.md
- docs/architecture.md
- docs/decisions.md

1. Canonical analytics
   - Derive student, instructor, and platform metrics from Enrollment,
     confirmed Order, LessonProgress, Submission, QuizAttempt, Course, and
     Notification data.
   - Do not derive revenue or student totals from embedded Course.students
     arrays after canonical migration.
   - Add bounded date ranges and pagination.
   - Add completion funnel, enrollment, active learner, in-progress, completed,
     quiz, and assignment metrics where data exists.

2. Student analytics
   - Add enrolled/in-progress/completed counts.
   - Add recent activity and continue-learning data.
   - Add course, assessment, and deadline overview.
   - Do not expose private submissions or other-user analytics.

3. Instructor analytics
   - Add owned course counts.
   - Add unique enrollment counts.
   - Add confirmed revenue.
   - Add course completion, engagement, grade distribution, and submission
     backlog only from authorized course data.

4. Admin analytics
   - Add platform user role/status counts.
   - Add course status counts.
   - Add enrollment/order/revenue/completion summaries.
   - Add trends only with consistent event definitions.

5. Certificates
   - Implement a canonical Certificate entity.
   - Generate only after all required lessons and required assessments are complete.
   - Store unique verification ID, user, course, issue date, completion evidence,
     and template/version.
   - Generate once per canonical enrollment.
   - Add a private student certificate download/view view.
   - Add a public verification endpoint/page that exposes minimal safe metadata.
   - Add PDF generation through a queue only if justified.

Testing:
- Completion rule edge cases.
- Required lesson/assessment missing case.
- Certificate duplicate generation.
- Public verification privacy.
- Revenue reconciliation.
- Student/instructor/admin metric authorization.
- Time-zone and date-range tests.

Acceptance criteria:
- Dashboard metrics reconcile to canonical database records.
- Unauthorized analytics cannot expose another user's or course's data.
- Certificate appears once and is immutable after issuance.
- Public verification does not reveal private student details.
- Frontend and backend loading/error/empty states are complete.
- Relevant docs/status are updated.

Do not implement AI features in this phase.
```

## Phase 5: AI and Semantic Features

### AI Implementation Prompt

```text
Act as a Senior AI Integration Engineer and Full-Stack Architect and implement
Phase 5 for LMS-15.

Read first:
- docs/ai-integration.md
- docs/feature-architecture.md
- docs/architecture.md
- docs/database-design.md
- docs/security-audit.md
- docs/feature-roadmap.md
- docs/implementation-status.md
- docs/implementation-guide.md
- docs/decisions.md
- docs/api-audit.md
- docs/testing-strategy.md

Implement AI features only after the phase dependencies are verified. Start
with low-risk instructor tools, then RAG, then search/recommendations.

1. Provider and configuration
   - Create a server-side provider adapter without exposing provider secrets.
   - Support environment-selected provider/model configuration.
   - Add timeout, retry, provider error, token, quota, and usage tracking.
   - Add schema validation for provider structured output.
   - Add feature-level usage limits and idempotency for expensive generation.
   - Never let provider failure block core LMS workflows.

2. P1 instructor tools
   - Implement lesson/document summarization.
   - Implement AI quiz draft generation.
   - Implement course outline and assignment/rubric drafts.
   - Verify course ownership server-side.
   - Store AI-assisted draft status and source IDs.
   - Require human review before publishing course content.

3. RAG resources
   - Add resource ingestion for supported lesson/document formats.
   - Validate file type and ownership.
   - Extract text, chunk it, preserve source IDs/positions/checksum, and embed it.
   - Add background jobs for extraction/embedding if justified.
   - Remove or deactivate chunks when source content is deleted or unpublished.
   - Add vector or MongoDB-compatible retrieval only when needed.

4. RAG assistant
   - Implement course-scoped chat.
   - Verify enrollment for students and ownership/admin permission for instructor
     tools.
   - Retrieve only visible, published, enrollment-authorized course chunks.
   - Return source citations and source IDs.
   - Refuse unsupported answers or clearly state uncertainty.
   - Defend against prompt injection in uploaded content.
   - Store minimum chat history and allow deletion/reporting.

5. Study and flashcards
   - Implement explain-simple, examples, practice, and review modes.
   - Implement flashcards from approved summaries/source text.
   - Prevent quiz/exam answer revelation.
   - Add source metadata and deduplication.

6. Semantic search
   - Generate embeddings for published course metadata.
   - Combine vector and keyword search with allowlisted course filters.
   - Fall back to MongoDB text/filter search.
   - Do not expose unpublished or inaccessible courses.

7. Recommendations
   - Start with deterministic category/tag affinity and progress gaps.
   - Derive recommendations from canonical Enrollment/LessonProgress/assessment data.
   - Exclude already enrolled courses and unavailable content.
   - Cache or batch recommendations if justified.
   - Move to ML/semantic models only after meaningful event volume exists.

Testing:
- Course ownership/enrollment boundaries.
- Retrieval cross-course isolation.
- Source citation completeness.
- Provider timeout, quota, invalid JSON, moderation, and retry behavior.
- Unpublished/deleted resource exclusion.
- AI output never bypasses instructor approval.
- Prompt-injection and secret redaction tests.
- Usage limit and cost metadata tests.

Acceptance criteria:
- All provider calls and secrets stay server-side.
- No student can retrieve another course or private resource.
- AI-generated course content remains draft until instructor approval.
- RAG answers include source IDs or transparently state insufficient context.
- Provider outage does not break core LMS routes.
- AI usage and AI-assisted content are auditable.
- Frontend has loading/error/quota/moderation states.
- Relevant docs/status are updated.

Do not implement live classrooms or real-time messaging in this phase.
```

## Phase 6: Live and Realtime Extensions

### AI Implementation Prompt

```text
Act as a Full-Stack Realtime Engineer and implement Phase 6 only after
LMS-10, LMS-11, LMS-17, and core LMS stability are verified.

Read:
- docs/feature-roadmap.md
- docs/feature-architecture.md
- docs/architecture.md
- docs/database-design.md
- docs/security-audit.md
- docs/testing-strategy.md
- docs/implementation-status.md
- docs/implementation-guide.md
- docs/decisions.md

Only implement this phase if documented product requirements exist for
real-time discussions or live classrooms. Do not add a provider or WebRTC
system solely for architectural novelty.

1. Realtime/community
   - Prefer asynchronous threads before WebSockets.
   - If websocket delivery is required, authenticate every connection.
   - Verify course enrollment or instructor ownership per room/channel.
   - Add message limits, moderation, reporting, retention, and read receipts.
   - Do not expose private course or student identifiers.

2. Live classrooms
   - Evaluate managed WebRTC/video services rather than maintaining low-level
     signaling infrastructure when provider complexity is not a learning goal.
   - Define scheduled session, host, attendee, role, recording, consent,
     moderation, and attendance entities.
   - Verify instructor/course ownership and enrolled student attendance.
   - Prevent recording or streaming when consent/entitlement is absent.
   - Add join/leave, late join, end-session, and provider-failure states.

3. Operations
   - Add provider monitoring and structured logs.
   - Add abuse/rate limits.
   - Add retention and deletion rules.
   - Ensure core LMS functionality remains available if realtime provider fails.

Testing:
- Rejected unauthenticated room joins.
- Cross-course room access.
- Recording consent.
- Disconnected/reconnecting participants.
- Host revoke and attendee removal.
- Message moderation and retention.
- Provider outage behavior.

Acceptance criteria:
- Live/realtime access is authorized for each room/channel.
- Recordings and transcripts follow consent and retention policy.
- Product can operate without realtime features during provider outage.
- Relevant docs/status are updated.

If no product requirement exists for this phase, mark LMS-17 as Deferred and
do not implement infrastructure.
```

## Cross-Phase Completion Prompt

### AI Verification Prompt

```text
Act as a Principal Software Architect and QA Engineer and verify the LMS after
the implementation phase is complete.

Read:
- docs/feature-roadmap.md
- docs/implementation-status.md
- docs/missing.md
- docs/api-audit.md
- docs/database-design.md
- docs/security-audit.md
- docs/testing-strategy.md
- docs/implementation-guide.md
- docs/architecture.md
- docs/decisions.md

Perform a repository-wide verification:

1. Trace every changed feature through frontend, API, middleware/controller,
   service, database, provider, response, and frontend state.
2. Verify that no route or UI mock is counted as complete without backend
   authorization and persistence.
3. Run the smallest relevant tests and builds first, then broader suites if
   needed.
4. Inspect for unrelated changes and remove only changes caused by this task.
5. Search for:
   - hardcoded secrets
   - client-supplied identity authority
   - missing authorization
   - missing validation
   - duplicate source-of-truth data
   - unsafe public media URLs
   - untested payment replay
   - missing loading/empty/error states
   - stale status documentation
   - TODO/FIXME comments introduced by implementation
6. Update:
   - docs/implementation-status.md
   - docs/missing.md
   - docs/api-audit.md
   - docs/database-design.md
   - docs/security-audit.md
   - docs/feature-roadmap.md
   - docs/decisions.md where architecture changed
7. Mark status only as:
   - In Progress
   - Implemented
   - Tested
   - Verified Complete
   - Blocked
8. Do not mark runtime provider behavior Verified Complete without execution
   against the relevant sandbox, database, or browser environment.
9. Report:
   - files changed
   - implemented feature IDs
   - test/build commands and results
   - remaining risks
   - blocked runtime checks
   - next recommended phase

Do not start the next roadmap phase unless explicitly requested.
```
