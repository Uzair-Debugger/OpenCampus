# Implementation Status

## Current Phase Status

Phases 0–4 implementation is complete. Phase 3 delivered administration, course
moderation, review/discussion moderation, and notification delivery. Phase 4
added canonical role-based analytics and completion certificates. Backend test
and frontend build checks pass; MongoDB-backed integration and browser
verification remain pending. Payment processing uses Stripe Checkout (free
courses bypass payment). AI-assisted learning is deferred and was intentionally
not implemented in Phase 4.

## Status Definitions

- **Not Started**: No verified implementation.
- **In Progress**: Work exists but incomplete.
- **Implemented**: Functional source/workflow exists.
- **Tested**: Automated test covers behavior.
- **Verified Complete**: Implemented and runtime-verified.
- **Blocked**: Dependency or external credential prevents completion.

## Feature Matrix

| ID | Feature | Priority | Status | Dependencies | Evidence/references |
|---|---|---|---|---|---|
| LMS-01 | Registration/login | P0 | Tested | JWT secret, account validation | `server/controllers/auth-controller/index.js`, `client/src/pages/auth/index.jsx` |
| LMS-01 | Password recovery | P0 | Not Started | Email provider, reset tokens | `missing.md` AUD-023 |
| LMS-01 | Refresh/revoke sessions | P0 | Not Started | Refresh cookies/token store | `security-audit.md` |
| LMS-02 | RBAC middleware | P0 | Tested | Environment secret | `server/middleware/auth-middleware.js`, route files |
| LMS-02 | Consistent route authorization | P0 | Implemented | LMS-02, LMS-05 | Protected route files and controllers |
| LMS-02 | Resource ownership checks | P0 | In Progress | ObjectId references | Course/progress/order controllers |
| LMS-03 | Admin dashboard | P1 | Implemented | Admin role | `client/src/pages/admin/index.jsx`, `server/routes/admin-routes.js`; server-side aggregates for users/courses/orders/moderation |
| LMS-03 | User status/role management | P1 | Implemented | Account status checks | `server/routes/admin-routes.js`; paginated search/filter/sort, self-protection, last-admin protection, audit, account-status notification |
| LMS-03 | Course moderation/audit | P1 | Implemented | Course status, AuditEvent | `server/models/AuditEvent.js`, admin moderation endpoints/UI, instructor submit-for-review flow, review reason/actor stored |
| LMS-03 | Category management | P1 | Implemented | Category model | `server/models/Category.js`, admin category CRUD/disable endpoints and UI; no duplicate slug writes |
| LMS-04 | Course create/edit/list/delete | P0 | Implemented | Ownership checks | Instructor course routes/controller/UI |
| LMS-04 | Published catalog | P1 | Implemented | Publication status/filter | Student course routes; search/pagination added |
| LMS-04 | Course approval workflow | P1 | Not Started | Course status/AuditEvent | LMS-03 |
| LMS-04 | Module/lesson structure and authoring | P1 | Implemented | Enrollment/progress compatibility | `client/src/components/instructor-view/courses/add-new-course/course-curriculum.jsx`, `server/models/Course.js`, course progress controller |
| LMS-04 | Draft/publish/archive workflow and validation | P1 | Implemented | Course fields and module lessons | Instructor editor and `server/controllers/instructor-controller/course-controller.js`; runtime publication test pending |
| LMS-04 | Category/tag entities | P1 | Not Started | Admin/category UI | `database-design.md` |
| LMS-05 | Free enrollment | P0 | Implemented | Enrollment entity | `/student/course/enroll/:id`; enrollment notification emitted on new enrollment |
| LMS-05 | Stripe Checkout create/capture | P0 | Implemented | Stripe keys, webhook secret | Server-loaded price, signed webhook, session verification, idempotent finalize |
| LMS-05 | Canonical enrollment | P0 | Implemented | Migration/backfill script | `server/models/Enrollment.js`, `server/services/enrollment-service.js` |
| LMS-05 | Duplicate purchase prevention | P0 | In Progress | Canonical enrollment | Order route/controller |
| LMS-06 | Cloudinary upload/delete | P1 | Implemented | Credentials, ownership | `server/helpers/cloudinary.js`, media routes |
| LMS-06 | Private/signed media | P0 | In Progress | Provider signed delivery, enrollment | Upload validation/cleanup remains; signed playback pending |
| LMS-06 | Captions/subtitles | P2 | Not Started | Lesson resource model | LMS-04 |
| LMS-06 | Downloadable resources | P1 | Not Started | Resource storage, entitlement | LMS-04 |
| LMS-07 | Basic progress/reset | P0 | Implemented | Enrollment | `server/models/CourseProgress.js`, progress controller |
| LMS-07 | Enrollment-bound progress | P0 | Implemented | Canonical enrollment | `server/models/LessonProgress.js`, progress controller |
| LMS-07 | Resume playback | P1 | In Progress | LessonProgress | Position fields and lesson selection implemented; player persistence pending |
| LMS-07 | Student dashboard | P1 | In Progress | Canonical enrollment/course list | Student courses and continue-learning UI |
| LMS-08 | Assignment model and policy | P1 | Implemented | Course ownership | `server/models/Assignment.js`; deadlines, score, late/resubmission policies |
| LMS-08 | Submission history and private attachments | P1 | Implemented | Enrollment, Cloudinary | `server/models/Submission.js`, `server/models/AssignmentFile.js`, `/api/assignments` APIs |
| LMS-08 | Grading, feedback, and instructor inbox | P1 | Implemented | Submission history | `server/routes/learning-routes.js`, `client/src/pages/course-assessments/index.jsx` |
| LMS-08 | Legacy submission backfill | P1 | Implemented; migration pending | Existing embedded submissions | `server/scripts/backfill-assessment-history.js`; database reconciliation required |
| LMS-09 | Quiz model and authoring policy | P1 | Implemented | Course ownership | `server/models/Quiz.js`; MCQ/true-false and release policy |
| LMS-09 | Timed attempt history and server scoring | P1 | Implemented | Enrollment/time/attempt rules | `server/models/QuizAttempt.js`, `server/services/assessment-service.js`, learning routes |
| LMS-09 | Quiz authoring, participation, and review UI | P1 | Implemented | Quiz APIs | `client/src/pages/course-assessments/index.jsx` |
| LMS-09 | Legacy quiz attempt backfill | P1 | Implemented; migration pending | Existing embedded attempts | `server/scripts/backfill-assessment-history.js`; database reconciliation required |
| LMS-10 | Review model | P2 | Implemented | Enrollment | `server/models/Review.js`; visible/reported/hidden/rejected moderation states and report metadata |
| LMS-10 | Review UI/moderation | P2 | Implemented | Enrollment/moderation | Course details review/report UI, admin review moderation queue/endpoints, visible-rating aggregate from Review records |
| LMS-10 | Questions/discussions | P2 | Implemented | Thread/message models/moderation | `server/models/CourseDiscussionThread.js`, `CourseDiscussionMessage.js`, async Q&A endpoints/UI, report/moderation, cross-course access checks |
| LMS-11 | Notification model/API | P1 | Implemented | Auth | `server/models/Notification.js`, list/unread-count/read/read-all endpoints, source metadata, ownership scoping |
| LMS-11 | Notification UI | P1 | Implemented | Frontend service | Student header notification panel with unread count, list, mark-read, mark-all-read |
| LMS-11 | Enrollment/deadline/email events | P1 | Implemented | Job/email provider | Enrollment/assignment/grade/moderation/account events; opt-out-aware email adapter; best-effort due-soon notifier (interval, deduped) |
| LMS-12 | Student analytics API | P1 | Tested | Canonical enrollment/progress | `server/services/analytics-service.js`, `/api/analytics/student`, `client/src/pages/student/analytics` |
| LMS-12 | Instructor analytics | P1 | Tested | Confirmed orders/progress | `/api/analytics/instructor`, `/api/courses/:courseId/analytics`, `client/src/pages/instructor/analytics` |
| LMS-12 | Platform analytics | P1 | Tested | Canonical aggregates | `/api/admin/analytics`, `client/src/pages/admin/analytics` |
| LMS-13 | Password hashing/bcrypt | P0 | Implemented | None | Auth controller |
| LMS-13 | JWT secret configuration | P0 | Implemented | Deployment env | Auth middleware/controller, `server/config/environment.js` |
| LMS-13 | Password reset | P0 | Not Started | Email/reset tokens | LMS-13 |
| LMS-13 | Rate limits/account lockout | P0 | Not Started | Redis optional | LMS-13 |
| LMS-14 | Completion certificates | P2 | Tested | Completion policy/storage | `server/models/Certificate.js`, `server/services/certificate-service.js`, `client/src/pages/student/certificates` |
| LMS-14 | Public verification | P2 | Tested | Certificate ID | `/api/certificates/:verificationId/verify`, `client/src/pages/certificate-verification` |
| LMS-15 | AI provider/config adapter and usage controls | P2 | Implemented | Server-only provider credentials | `server/services/ai/provider-adapter.js`, `server/config/ai-config.js`, `server/models/AiUsage.js` |
| LMS-15 | AI lesson summaries/instructor drafts | P2 | Implemented | Lesson text/provider adapter, course ownership | `server/services/ai/ai-service.js`, `server/routes/ai-routes.js`, `server/models/AiDraft.js` |
| LMS-15 | RAG course assistant | P2 | Implemented | Chunks/embeddings/enrollment | `server/models/AiResource.js`, `AiResourceChunk.js`, `AiChatMessage.js`, `server/routes/ai-routes.js` |
| LMS-15 | AI quiz/flashcards | P2 | Implemented | Lesson content/provider; human review | `server/models/AiDraft.js`, `server/services/ai/ai-service.js`, `client/src/components/ai/ai-assistant-panel.jsx` |
| LMS-15 | Semantic search/recommendations | P3 | Implemented (baseline) | Search metadata/event data | `server/services/ai/ai-service.js`, `server/routes/ai-routes.js` |
| LMS-16 | Backend middleware tests | P0 | Tested | Node test runner | `server/test/auth-middleware.test.js` |
| LMS-16 | Backend API smoke tests | P0 | Tested | Node test runner | `server/test/api-smoke.test.js` |
| LMS-16 | Frontend unit/component tests | P1 | Not Started | Test runner | `testing-strategy.md` |
| LMS-16 | E2E critical workflows | P1 | Not Started | Sandbox/config/browser tool | `testing-strategy.md` |
| LMS-17 | Live classrooms | P3 | Deferred | Product demand/provider | LMS-17 |

## Highest-Priority Incomplete Work

1. Harden environment and account security.
2. Complete route authorization and ownership.
3. Canonicalize enrollment and payment.
4. Protect lesson media and progress.
5. Run and reconcile the Phase 2 assessment-history migration.
6. Verify authenticated Cloudinary upload and temporary signed downloads.
7. Add MongoDB-backed integration and end-to-end testing.
8. Complete course lesson media entitlement and resume-playback work from Phase 1.

## Phase 0 Implementation Evidence

- Environment validation added in `server/config/environment.js`.
- Stable HTTP response and error helpers added in `server/middleware/http-middleware.js`.
- JWT authentication now resolves the current active database user and no longer
  relies on a development fallback secret.
- Protected student identity routes derive identity from `req.user` instead of
  client-supplied IDs.
- Role/owner checks cover instructor, admin, order, media, progress, and learning
  route families.
- Registration rejects admin role and validates email/password/role input.
- Login has a basic in-memory throttling middleware.
- API smoke and authentication middleware tests pass.
- Frontend auth forms provide loading and success/error feedback.

## Phase 3 Implementation Evidence

- Admin dashboard now returns server-side aggregates (role counts, course status counts, pending moderation, reported reviews, revenue/orders).
- User management supports paginated search/filter/sort, role/status updates, instructor verification, self-protection, last-admin protection, audit records, and account-status notifications.
- Category management uses a canonical `Category` model with slug uniqueness, admin CRUD/disable, and audit records.
- Enrollment management uses canonical `Enrollment` records with paginated admin list and status updates plus audit/notification.
- Course moderation uses explicit transitions (`draft/in_review/changes_requested/published/archived`) with admin approve/reject/request-changes/archive/restore actions, stored reason/actor, audit events, and instructor notifications. Instructors submit for review; direct instructor publish is blocked.
- Reviews enforce one review per student/course (unique index), enrollment policy, visible-rating aggregation, report state, and admin moderation. Public review listing excludes hidden/rejected reviews.
- Community uses async course discussion threads/messages with author/course/status/report/moderation fields, enrollment/owner access checks, and cross-course access prevention. Instructor/student replies generate notifications.
- Notifications include source/type metadata, paginated list, unread count, mark-read, mark-all-read, and ownership-scoped access.
- Email delivery uses an opt-out-aware provider adapter (`EMAIL_PROVIDER=console` supported). Failures are logged and do not fail LMS actions. Due-soon reminders run as a best-effort deduped in-process interval.
- Automated checks: server Node tests pass (36/36) and client production build passes. Phase 3 implementation is complete; MongoDB-backed integration, live Stripe, and browser verification remain recommended before production deployment.
- Payments now use Stripe Checkout with server-derived pricing, session verification, a signed webhook, and idempotent enrollment finalization. Free courses bypass payment entirely.

## Phase 4 Implementation Evidence

- Analytics are derived from `Enrollment`, confirmed `Order`, `LessonProgress`,
  `Submission`, `QuizAttempt`, `Course`, and `Notification` records. Embedded
  `Course.students` is not used for metrics.
- Date-only ranges are interpreted in UTC with an inclusive `23:59:59.999Z` end
  day, a default 30-day window, and a 366-day maximum. Pagination is bounded.
- Student analytics exposes only the authenticated learner's enrollments,
  progress, counts, deadlines, and activity. No private submission content or
  other-user data is returned.
- Instructor analytics is scoped to owned courses; revenue comes only from
  confirmed non-refunded orders in the requested date range for those courses.
  Student, instructor, and admin analytics include distinct active learners
  from canonical enrollment, progress, submission, and quiz events. Completion
  funnels match progress to its canonical enrollment ID; admin analytics
  includes role/status counts, course status counts, summaries, and UTC trends.
- `Certificate` has unique verification IDs, enrollment IDs, and
  `(userId, courseId)` pairs. Schema and query guards prevent issue fields from
  being changed or a certificate from being deleted; only status may be changed.
- Certificates are issued only after every course lesson is completed, every
  assignment is submitted, and every quiz satisfies its pass threshold. Issuance
  is once per canonical enrollment, and completion evidence uses the latest
  required completion event. Duplicate/racing issuance returns the existing
  credential.
- Public verification returns only `verificationId`, `valid`, `courseTitle`,
  `issueDate`, and `templateVersion`. It never exposes user identity, email,
  grades, evidence, or submissions.
- Certificate delivery is an HTML printable view (`window.print()`); no PDF
  queue was added because ADR-005 does not justify one at current volume.
- Automated checks: `cd server && npm test` passes 67/67, including completion,
  duplicate issuance, verification privacy, revenue reconciliation,
  authorization, and UTC range tests. `cd client && npm run build` passes.
  MongoDB-backed integration, live Stripe, and browser verification remain
  recommended before production deployment.

## Phase 5 Implementation Evidence

- All AI provider calls are server-side behind `openai-compatible` HTTP adapter
  in `server/services/ai/provider-adapter.js`. Credentials are read only from
  server environment variables; no key, prompt, or provider payload is sent to
  React. The adapter enforces timeout, retry/backoff, quota/auth/moderation and
  provider error mapping, JSON extraction, schema validation, token and
  estimated-cost usage, and secret redaction in error messages.
- `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_EMBEDDING_MODEL`, `AI_BASE_URL`,
  timeouts, limits, and quotas are configured in `server/config/ai-config.js`
  and documented in `server/.env.example`. Core LMS routes remain available
  when AI is not configured or a provider times out.
- Instructor-only draft endpoints cover lesson summaries, quiz drafts, course
  outline/assignment/rubric drafts, and flashcards. Every draft stores course,
  source IDs/refs, creator, provider/model, prompt version, input checksum, and
  an optional idempotency key. Drafts default to `draft`; only an owner/admin
  may approve or reject, and AI output does not create published course content
  automatically.
- RAG ingestion indexes supported text, markdown, HTML, and JSON content from
  course lessons and instructor document text. Chunk records preserve offsets,
  text hashes, source titles/types, course/lesson IDs, active state, and
  embeddings when configured. Course publish/unpublish transitions synchronize
  resource visibility and chunk activation. Re-ingesting the same lesson/source
  deactivates stale resources/chunks.
- Course chat, explain-simple, examples, practice, and review modes require
  canonical enrollment or owner/admin access, retrieve only active indexed
  chunks from published-visible resources in the requested course, and return
  source IDs/citations. Unsupported context returns an explicit insufficient
  context response; assessment-answer requests are refused. Chat history is
  user/course-scoped and supports clear and report actions. Uploaded content is
  treated as untrusted data in system prompts and prompt-injection patterns
  have focused tests.
- Semantic search is currently a published-course keyword/filter baseline with
  an optional embedding call and safe fallback. Recommendations are
  deterministic category/level affinity derived from canonical Enrollment and
  Course data, excluding enrolled/unpublished courses.
- Automated checks: `cd server && npm test` passes 83/83, including provider
  schema/timeout/quota/moderation/secret-redaction tests, AI route auth tests,
  prompt-injection/chunk/citation tests, and existing ownership/analytics
  suites. `cd client && npm run build` passes. MongoDB-backed RAG retrieval,
  live provider credentials, and browser workflows remain recommended before
  production deployment.

## Phase 2 Implementation Evidence

- Course editor now supports ordered modules, video/text lessons, course draft,
  publish, and archive actions with client/server validation and error states.
- Published content is validated server-side; course owner identity and
  enrollment counts are derived from database records.
- `Submission` and `QuizAttempt` provide numbered history records with unique
  compound indexes. Legacy arrays remain intact pending the idempotent backfill.
- Assignment deadlines, late policy, attempt limits, private file ownership,
  instructor grading ownership, and score boundaries are enforced by the API.
- Quiz question validation, enrollment, server start/expiry, attempt limits,
  answer completeness, server scoring, and result release are implemented.
- Instructor-controlled quiz results have an owner-only explicit release action.
- Student quiz projections omit correct answer indexes; instructors can review
  attempts and grade/feedback notifications are emitted.
- `server/test/assessment-service.test.js`, `assessment-model.test.js`, and
  `cloudinary-assessment.test.js` plus protected endpoint smoke coverage pass
  as part of `npm test`.
- Backend suite: 32 tests pass. Frontend production build passes. No live
  MongoDB, Cloudinary, authenticated-user integration, or browser workflow was
  available for runtime verification; do not mark these flows Verified Complete.
