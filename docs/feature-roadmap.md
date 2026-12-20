# Feature Implementation Roadmap

## Feature IDs

Feature IDs are reused in `implementation-status.md`.

| ID | Feature |
|---|---|
| LMS-01 | Registration/login |
| LMS-02 | RBAC and authorization |
| LMS-03 | Admin management |
| LMS-04 | Course management/catalog |
| LMS-05 | Enrollment and payment |
| LMS-06 | Video/media delivery |
| LMS-07 | Student progress/dashboard |
| LMS-08 | Assignments/submissions/grading |
| LMS-09 | Quizzes and attempts |
| LMS-10 | Reviews/community |
| LMS-11 | Notifications |
| LMS-12 | Learning/platform analytics |
| LMS-13 | Security/account recovery |
| LMS-14 | Certificates |
| LMS-15 | AI/RAG features |
| LMS-16 | Testing and operational quality |
| LMS-17 | Live/community extensions |

## Phase 0: Security and Baseline Correctness

**Objectives**

- Prevent unauthenticated or unauthorized access.
- Remove unsafe authority from client request bodies.
- Establish testable API startup.

**Features**

- LMS-01, LMS-02, LMS-13, LMS-16.

**Dependencies**

- JWT secret configuration.
- MongoDB test database.
- Existing User and course models.

**Database changes**

- Unique normalized email.
- Unique canonical future enrollment index.
- No destructive migration.

**Backend tasks**

- Startup environment validation.
- Refresh/reset session design.
- Apply auth/role/ownership middleware to legacy routes.
- Centralize validation and error responses.
- Export app for tests.

**Frontend tasks**

- Auth loading/error states.
- Login/register role UX.
- Route guard behavior for admin/instructor/student.
- Remove token/debug logging.

**Testing**

- Auth middleware unit tests.
- Protected-route integration tests.
- Registration/login tests.
- Account status tests.

**Acceptance criteria**

- Missing/invalid bearer token returns 401.
- Unauthorized role returns 403.
- Production startup fails on missing JWT/database/provider configuration.
- No route accepts user identity for access decisions if JWT identity differs.

**Status:** Implemented; manual provider/database verification pending

## Phase 1: Canonical Enrollment and Course Delivery

**Objectives**

- Make enrollment, catalog, and progress represent actual server truth.

**Features**

- LMS-04, LMS-05, LMS-06, LMS-07.

**Dependencies**

- Phase 0 complete.
- Canonical Enrollment model.
- Provider sandbox credentials.

**Database changes**

- Add Enrollment.
- Add Module, Lesson, LessonProgress.
- Migrate confirmed Orders and existing purchased course arrays.
- Add ObjectId references and indexes.

**Backend tasks**

- Stripe Checkout session verification and idempotent finalization (including signed webhook).
- Free enrollment endpoint.
- Published catalog/read rules.
- Enrollment entitlement middleware.
- Lesson resume and completion APIs.
- Signed/private media URLs.

**Frontend tasks**

- Catalog pagination/search/loading/error.
- Course purchase/enroll result.
- Student dashboard continue learning.
- Resumable video player.
- Course curriculum lesson selection.

**Testing**

- Enrollment duplicate/replay tests.
- Payment capture tests with mocked Stripe sessions/webhooks.
- Lesson access tests for preview/enrolled/non-enrolled.
- Progress/resume tests.

**Acceptance criteria**

- Non-enrolled student cannot access paid lesson URL or progress API.
- Free/paid enrollment ends with one unique enrollment.
- Catalog includes only published courses.
- Progress resumes from persisted position.
- Stripe webhook/callback cannot create duplicate enrollment.

**Status:** Implemented with runtime verification and provider/media signing remaining

## Phase 2: Instructor and Assessment Workflows

**Objectives**

- Complete course authoring and assessment submission/grading.

**Features**

- LMS-04, LMS-08, LMS-09.

**Dependencies**

- Canonical course modules/lessons.
- Enrollment model.
- Assignment/resource storage.

**Database changes**

- Submission attempt history.
- Quiz attempt history.
- Due dates and time limits.
- Grade/feedback fields.

**Backend tasks**

- Instructor submission and grading APIs.
- Server-side quiz scoring and time limits.
- Attachment validation and private storage.
- Deadline enforcement and resubmission rules.

**Frontend tasks**

- Course curriculum editor.
- Assignment create/list/detail pages.
- Submission and resubmission UI.
- Quiz authoring and attempt UI.
- Result, feedback, and grade UI.

**Testing**

- Ownership tests.
- Grading score boundaries.
- Time-limit edge cases.
- Duplicate attempts.
- Late submission rules.

**Acceptance criteria**

- Only owner/admin creates or grades course assessments.
- Student cannot alter quiz score or correct answers.
- Submission/attempt history is retained.
- Results obey release and visibility rules.

**Status:** Implemented in code; MongoDB/provider/browser workflows remain to be verified

**Implementation evidence (Phase 2, 2026-12-17)**

- `Course` authoring now edits ordered embedded modules/lessons, supports video
  and text lessons, validates required publish content, and exposes draft,
  publish, and archive actions. Legacy `curriculum` data is read as a fallback.
- Course progress now flattens canonical modules into its existing lesson UI and
  accepts explicit completion for text lessons.
- Assignment policy and numbered submissions are stored in `Assignment` and
  `Submission`; instructor grading is owner-scoped and score-bounded.
- New assignment files use authenticated Cloudinary raw storage and short-lived
  download URLs behind enrollment/owner authorization.
- Quiz attempts are stored in `QuizAttempt`; the server starts/times attempts,
  enforces limits/deadlines, calculates scores, and strips answer keys from
  student projections. Instructor-held results have an owner-only release action.
- Instructor and student assessment pages support authoring, submission,
  resubmission, grading/feedback, quiz participation, result visibility, and
  instructor attempt review.
- `server/scripts/backfill-assessment-history.js` migrates embedded historical
  assignment submissions and quiz attempts without deleting legacy arrays.
- Automated Node tests cover validation/scoring/result privacy/schema indexes
  and unauthenticated route rejection. Cloudinary SDK calls are mocked to check
  authenticated raw delivery options. The live provider/database/browser matrix
  remains pending.

**Remaining verification**

- Run the history migration against a verified MongoDB backup, then compare
  migrated attempt counts and grades with legacy embedded arrays.
- Verify authenticated Cloudinary raw uploads, signed download URL expiration,
  and cleanup in a sandbox account.
- Exercise student/instructor ownership, deadlines, resubmissions, attempt
  replay, grading, and course publication with real test users and MongoDB.
- Validate the responsive UI manually and run the complete workflow test matrix.

## Phase 3: Administration, Community, and Notifications

**Objectives**

- Moderate platform activity and communicate meaningful events.

**Features**

- LMS-03, LMS-10, LMS-11.

**Dependencies**

- Stable course status and enrollment.
- Email provider.
- Background job system.

**Database changes**

- Course review status.
- AuditEvent.
- Category entity.
- Notification delivery status.
- Discussion/thread entities if implemented.

**Backend tasks**

- Course approval workflow.
- Category CRUD.
- Review moderation/reporting.
- Notification event producers.
- Email templates and retry.
- Admin audit log.

**Frontend tasks**

- Admin moderation queue.
- Category management.
- Notification center.
- Review UI/reporting.
- Optional async Q&A.

**Testing**

- Admin privilege tests.
- Audit event tests.
- Email job retry tests.
- Notification read/ownership tests.

**Acceptance criteria**

- Admin actions create audit events.
- Notifications cannot be read by another user.
- Course moderation uses explicit status transitions.
- Email/provider failure does not break core LMS action.

**Status:** Implemented (automated tests passing; MongoDB/provider/browser runtime verification pending)

## Phase 4: Certificates and Analytics

**Objectives**

- Produce verifiable outcomes and role-specific insight.

**Features**

- LMS-12, LMS-14.

**Dependencies**

- Canonical progress.
- Assessment completion rules.
- Analytics events.
- Certificate storage/template.

**Database changes**

- Certificate.
- Learning activity/event.
- Analytics rollup collections if needed.

**Backend tasks**

- Completion eligibility service.
- Certificate generation.
- Public verification endpoint.
- Student/instructor/platform summaries.

**Frontend tasks**

- Student certificate page.
- Public verification page.
- Instructor analytics dashboard.
- Admin trends.

**Testing**

- Completion eligibility edge cases.
- Certificate uniqueness.
- Public verification privacy.
- Aggregation reconciliation.

**Acceptance criteria**

- Certificate is issued once for a completed enrollment.
- Verification does not expose private student data.
- Dashboard values reconcile with canonical records.

**Status:** Implemented (67 server tests and client production build pass; MongoDB/browser verification pending)

## Phase 5: AI and Search

**Objectives**

- Add bounded AI value after core LMS and data safety are stable.

**Features**

- LMS-15.

**Dependencies**

- Stable lesson/resource entities.
- Signed uploads.
- RAG content extraction.
- Usage quotas and provider adapter.

**Database changes**

- AI usage.
- AI job.
- Course chunks.
- Quiz drafts.
- Chat history/feedback.

**Backend tasks**

- Provider adapter.
- Lesson summarization.
- Instructor quiz/outline drafts.
- RAG ingestion and retrieval.
- Enrollment-authorized chat.
- Semantic search.

**Frontend tasks**

- Review drafts.
- Course assistant.
- Source citations.
- Usage/quota states.
- AI feedback/reporting.

**Testing**

- Ownership/enrollment tests.
- Prompt/source isolation.
- JSON schema validation.
- Provider timeout/quota handling.
- Unpublished/deleted content exclusion.

**Acceptance criteria**

- AI output remains a draft until approved.
- AI cannot cross course or enrollment boundaries.
- Source IDs are returned for RAG answers.
- Core LMS works if provider is unavailable.

**Status:** Implemented in code (83 server tests and client production build pass; MongoDB/provider/browser verification pending). Instructor draft tools, RAG ingestion/retrieval/chat, study modes, flashcards, deterministic search/recommendations, and provider/usage controls were added. Live classroom and real-time messaging remain out of scope.

## Phase 6: Live and Realtime Extensions

**Objectives**

- Add only if product demand exists.

**Features**

- LMS-17.

**Dependencies**

- Stable notifications.
- Community moderation.
- Video provider or WebRTC service.

**Status:** Deferred
