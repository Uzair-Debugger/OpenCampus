# API Audit

## Response Convention

### Success

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

### Error

```json
{
  "success": false,
  "code": "STABLE_ERROR_CODE",
  "message": "Human-readable explanation",
  "details": []
}
```

Use stable codes rather than embedding code logic in UI English strings.

## Authentication APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Response/Error | Status | Improvements |
|---|---|---|---|---|---|---|---|---|
| `/auth/register` | POST | Create account | No | Public registration allowlisted | Email/password/role validation | Stable success/error JSON | Implemented, Phase 0 complete | Add verification flow during later account-security work |
| `/auth/login` | POST | Return JWT | No | Public | Email/password validation and in-memory rate limit | Stable success/error JSON | Implemented, Phase 0 complete | Add distributed rate limiting and refresh/revocation |
| `/auth/check-auth` | GET | Return JWT identity | Bearer | Authenticated active account | Token and database user lookup | Stable success/error JSON | Implemented | Return permissions/refresh in later account-security work |
| `/auth/logout` | POST | Clear server-facing auth event | Bearer | Authenticated | Token | Stable success/error JSON | Implemented as token-scoped client logout | Add refresh/session revocation |

## Instructor APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/instructor/course/add` | POST | Create draft/published course | Required | Instructor/Admin | Title/category/content/status allowlist | Implemented, Phase 2 | Server-derived owner; validate required content before publish |
| `/instructor/course/get` | GET | List owned/all courses | Required | Instructor/Admin | Owner filter; canonical enrollment count | Implemented, Phase 2 | Add pagination when course lists grow |
| `/instructor/course/get/details/:id` | GET | Course detail | Required | Owner/Admin | ID only | Implemented, incomplete | Publish preview policy and validation |
| `/instructor/course/update/:id` | PUT | Update course/status/modules | Required | Owner/Admin | Field allowlist, publication validation, status transition | Implemented, Phase 2 | Course approval remains admin workflow |
| `/instructor/course/:id/modules` | GET/PUT | Read/write module and lesson structure | Required | Owner/Admin | Course ID; module array | Implemented, Phase 1/2 | Embedded course modules, legacy curriculum fallback |
| `/instructor/course/:id` | DELETE | Delete course | Required | Owner/Admin | ID only | Implemented, incomplete | Prefer archive; block active dependencies |
| `/media/upload` | POST | Upload a file | Required | Instructor/Admin | Multer only | Implemented, incomplete | Signed upload, MIME/size, cleanup |
| `/media/bulk-upload` | POST | Upload multiple files | Required | Instructor/Admin | Array only | Implemented, incomplete | Validate count/types and partial failures |
| `/media/delete/:id` | DELETE | Delete provider asset | Required | Instructor/Admin | ID only | Implemented, incomplete | Verify asset ownership |

## Student Catalog APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/student/course/get` | GET | List published courses | No | Public | Search/filter allowlist, offset pagination | Implemented, Phase 1/2 | Public projection only exposes free-preview lesson media |
| `/student/course/get/details/:id` | GET | Public course detail | Optional bearer | Published; owner/admin preview; enrolled content | ObjectId | Implemented; public projections omit non-preview media/PII | Enrolled lesson URLs remain unsigned; see LMS-06 |
| `/student/course/purchase-info/:id` | GET | Check enrollment | Required | Self from JWT | Course ObjectId | Implemented, Phase 1 | Canonical Enrollment read |

## Purchase APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/student/order/create` | POST | Create Stripe Checkout session | Required | Student/Admin | Server-loaded course ID, published/price/free checks | Implemented | Keep Stripe keys/webhook configured for runtime verification |
| `/student/order/capture` | POST | Verify session and enroll | Required | Order owner/Admin | Session/order match, amount and metadata checks | Implemented | Signed webhook remains the production source of truth |
| `/api/payments/stripe/webhook` | POST | Finalize paid orders | Stripe signature | Webhook secret | Raw body signature, session id match | Implemented | Verify live signed events in Stripe test mode |

## Student APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/student/courses-bought/get` | GET | List enrolled courses | Required | Self from JWT | None | Implemented, Phase 1 | Canonical Enrollment data |
| `/student/course-progress/get/:courseId` | GET | Read progress | Required | Self from JWT; enrollment | Course ObjectId | Implemented, Phase 1/2 | Playback position persistence remains incomplete |
| `/student/course-progress/mark-lecture-viewed` | POST | Mark lesson viewed | Required | Self enrolled | Partial | Implemented, incomplete | Resume position, completion rules |
| `/student/course-progress/reset-progress` | POST | Reset progress | Required | Self enrolled | Partial | Implemented, incomplete | Confirm semantics and audit |

## Admin APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/api/admin/dashboard` | GET | Legacy platform overview | Required | Admin | None | Implemented, partial | Use `/api/admin/analytics` for canonical metrics |
| `/api/admin/analytics` | GET | Canonical platform analytics with UTC ranges and pagination | Required | Admin | Bounded from/to, page/limit | Implemented, Phase 4 | Role/status counts, active learners, summaries, enrollment-bound funnel, and trends |
| `/api/admin/users` | GET | Search/paginate users | Required | Admin | Partial | Implemented, partial | Limits, sort, role/filter |
| `/api/admin/users/:id` | PATCH | Change role/status | Required | Admin | Partial allowlist | Implemented, partial | Prevent last-admin disable, audit |
| `/api/admin/courses/:id/publish` | PATCH | Set publish boolean | Required | Admin | Minimal | Implemented, partial | Replace with status transition |

## Learning APIs

The `/api` route family includes reviews, assignments, quizzes,
notifications, and analytics. Assessment routes are now backed by canonical
attempt records and course-owner/enrollment checks. Provider/database behavior
still requires sandbox runtime verification.

| Endpoint | Method | Purpose | Auth/authorization and validation | Status |
|---|---|---|---|---|
| `/api/courses/:courseId/assignments` | GET/POST | List assignments or create one | Bearer; student enrollment or owner/admin; validated fields | Implemented, Phase 2 |
| `/api/assignments/:id` | PUT | Edit assignment policy/content | Bearer; course owner/admin; validated fields | Implemented, Phase 2 |
| `/api/assignments/:id/files` | POST | Upload private resource/submission file | Bearer; owner/admin or enrolled student; MIME/size/role checks | Implemented; provider runtime unverified |
| `/api/assignments/:id/files/:fileId/url` | GET | Get expiring private file URL | Bearer; enrolled student or course owner/admin; file ownership | Implemented; provider runtime unverified |
| `/api/assignments/:id/submissions` | POST | Submit text/file; create a numbered attempt | Bearer student; enrollment, deadline, attempt/file-owner checks | Implemented, Phase 2 |
| `/api/assignments/:id/submissions` | GET | Instructor submission inbox | Bearer instructor/admin; course ownership | Implemented, Phase 2 |
| `/api/submissions/:submissionId/grade` | PATCH | Grade submission and notify student | Bearer instructor/admin; course ownership and score bounds | Implemented, Phase 2 |
| `/api/courses/:courseId/quizzes` | GET/POST | List student-safe quizzes or create quiz | Bearer; enrollment for students, owner/admin for authoring | Implemented, Phase 2 |
| `/api/quizzes/:id` | PUT | Edit quiz before its first attempt | Bearer instructor/admin; owner and input validation | Implemented, Phase 2 |
| `/api/quizzes/:id/start` | POST | Start/resume timed attempt | Bearer student; enrollment, due date, attempt limit | Implemented, Phase 2 |
| `/api/quizzes/:id/attempt` | POST | Submit answer indexes; server scores | Bearer student; own active attempt, completeness, timer | Implemented, Phase 2 |
| `/api/quizzes/:id/attempts` | GET | Instructor attempt review | Bearer instructor/admin; course ownership | Implemented, Phase 2 |
| `/api/quizzes/:id/release-results` | PATCH | Release instructor-held quiz results | Bearer instructor/admin; course ownership and instructor release policy | Implemented, Phase 2 |
| `/api/courses/:courseId/analytics` | GET | Canonical course enrollment/assessment/revenue overview | Bearer instructor/admin; course ownership; bounded UTC range | Implemented, Phase 4 |
| `/api/courses/:courseId/reviews` | GET/POST | Create/list course reviews | Bearer; enrollment for writes | Implemented, partial; moderation remains |
| `/api/notifications` | GET | List current user's notifications | Bearer; self-scoped | Implemented, partial |
| `/api/analytics/student` | GET | Student summary, funnel, courses, assessments, deadlines, activity | Bearer student; JWT identity; bounded UTC range/pagination | Implemented, Phase 4 |
| `/api/analytics/instructor` | GET | Owned-course summary, active learners, funnel, grades, backlog, trends | Bearer instructor/admin; admin may target one instructor; bounded UTC range/pagination | Implemented, Phase 4 |

Active learners count distinct users with an enrollment, lesson-progress update,
submitted assignment, or submitted quiz event in the requested UTC range.
Enrollment funnel stages are matched by canonical `enrollmentId`, not merely
course ID.

## Certificate APIs (Phase 4, implemented)

| Endpoint | Method | Purpose | Auth/authorization and validation | Status |
|---|---|---|---|---|
| `/api/certificates` | POST | Issue a certificate for the authenticated student's course | Bearer student; canonical enrollment and full completion required | Implemented |
| `/api/certificates/mine` | GET | List the current user's certificates | Bearer student; self-scoped, paginated | Implemented |
| `/api/certificates/mine/:certificateId` | GET | View one private certificate | Bearer student; self-scoped; invalid ID rejected | Implemented |
| `/api/certificates/:verificationId/verify` | GET | Minimal public verification metadata | Public; no student identity, grades, or evidence | Implemented |

Certificate errors use the same stable envelope as assessment APIs:
`{ "success": false, "code": "...", "message": "...", "details": [...] }`.
Missing requirements return `409 CERTIFICATE_NOT_ELIGIBLE`; duplicate issuance
returns the existing certificate with `alreadyIssued: true`.

### Assessment response and error behavior

Assessment success responses use `{ "success": true, "data": ... }`. Errors use
`{ "success": false, "code": "...", "message": "...", "details": [...] }` where
field details apply. Validation is `400`, missing/invalid auth `401`, wrong
role/resource `403`, absent record `404`, conflicting state/attempt/deadline
`409`, and unexpected provider/database failures are sanitized `500` responses.
Correct quiz answer indexes are removed from student quiz projections; result
scores follow `resultRelease`.

Dynamic API responses are sent with `Cache-Control: no-store`, and Express ETags
are disabled. Clients must receive the current JSON response instead of a
conditional `304 Not Modified`, which Axios does not treat as a normal success
response for authentication checks.

## Phase 3 Admin/Community/Notification APIs (implemented)

| Endpoint | Method | Auth/authorization | Notes |
|---|---|---|---|
| `/api/admin/dashboard` | GET | Admin | Server aggregates: roles, course statuses, pending moderation, reported reviews, orders/revenue |
| `/api/admin/users` | GET/PATCH | Admin | Paginated search/filter/sort; safe role/status/verification updates; last-admin/self protection; audit + notification |
| `/api/admin/instructors` | GET | Admin | Instructor listing/verification view |
| `/api/admin/courses` | GET | Admin | Moderation queue/list with filters |
| `/api/admin/courses/:id` | GET | Admin | Course detail/preview for moderation |
| `/api/admin/courses/:id/moderation` | PATCH | Admin | Explicit transition actions: approve/reject/request_changes/archive/restore_draft; reason/actor/audit/notification |
| `/api/admin/courses/:id/publish` | PATCH | Admin | Compatibility endpoint mapped to moderated transitions (audited) |
| `/api/admin/categories` | GET/POST/PATCH/DELETE | Admin | Category CRUD/disable; slug uniqueness; no duplicate/unsafe writes |
| `/api/admin/enrollments` | GET/PATCH | Admin | Canonical enrollment management and status updates |
| `/api/admin/reviews` | GET | Admin | Review moderation queue |
| `/api/admin/reviews/:id/moderation` | PATCH | Admin | Visible/hidden/rejected moderation with audit |
| `/api/admin/audit-events` | GET | Admin | Audit event listing |
| `/api/courses/:courseId/reviews` | GET/POST | Authenticated; student enrolled for write | One review per student/course policy; visible aggregate |
| `/api/courses/:courseId/reviews/:reviewId/report` | POST | Authenticated course access | Report sets review to reported |
| `/api/courses/:courseId/discussions` | GET/POST | Enrolled student or course owner/admin | Async Q&A threads; cross-course access prevented |
| `/api/discussions/:threadId/messages` | GET/POST | Enrolled student or course owner/admin | Thread replies; instructor/student notification |
| `/api/discussions/:threadId/report` | POST | Course access | Report thread |
| `/api/discussions/messages/:messageId/report` | POST | Course access | Report message |
| `/api/notifications` | GET | Authenticated owner | Paginated list + unreadCount; optional unread filter |
| `/api/notifications/unread-count` | GET | Authenticated owner | Unread count |
| `/api/notifications/:id/read` | PATCH | Authenticated owner | Mark one read (ownership enforced) |
| `/api/notifications/read-all` | POST | Authenticated owner | Mark all read |

## Cross-Cutting Improvements

## Phase 1 Implemented APIs

| Endpoint | Method | Status |
|---|---|---|
| `/student/course/enroll/:id` | POST | Implemented free enrollment; paid courses require payment |
| `/student/course/get` | GET | Implemented published-only filtering, search, pagination, sorting |
| `/student/courses-bought/get` | GET | Implemented canonical Enrollment reads |
| `/student/course-progress/get/:courseId` | GET | Implemented canonical Enrollment and LessonProgress reads |
| `/student/course-progress/mark-lecture-viewed` | POST | Implemented enrollment and lesson ownership with position/completion |
| `/instructor/course/:id/modules` | GET/PUT | Implemented module/lesson structure for course owners/admin |

1. Export `app` separately from listening for tests.
2. Add centralized not-found and error middleware.
3. Migrate routes away from user-supplied authority.
4. Add ObjectId and string-limit validation.
5. Add pagination and sort allowlists.
6. Remove `console.log` and log sanitized correlation IDs.
7. Add idempotency for order capture and media delete.
8. Add CORS origin allowlist and provider callback verification.

## Phase 5 AI APIs

All AI routes are mounted under `/api/ai` and require a bearer token.
Instructor routes additionally require instructor/admin role and course
ownership. Student chat/history routes require canonical enrollment. Student
identity is always taken from the JWT.

| Endpoint | Method | Auth/authorization | Purpose | Status |
|---|---|---|---|---|
| `/api/ai/courses/:courseId/ingest/lesson` | POST | Owner/Admin | Index course/lesson text for retrieval | Implemented |
| `/api/ai/courses/:courseId/ingest/document` | POST | Owner/Admin | Index allowlisted document text (`text/plain`, Markdown, HTML, JSON) | Implemented |
| `/api/ai/courses/:courseId/summaries` | POST | Owner/Admin | Generate an instructor-reviewed summary draft | Implemented |
| `/api/ai/courses/:courseId/quiz-drafts` | POST | Owner/Admin | Generate a schema-validated quiz draft | Implemented |
| `/api/ai/courses/:courseId/drafts/:kind` | POST | Owner/Admin | Generate outline/assignment/rubric drafts | Implemented |
| `/api/ai/courses/:courseId/flashcards` | POST | Owner/Admin | Generate deduplicated flashcard drafts | Implemented |
| `/api/ai/courses/:courseId/drafts` | GET | Owner/Admin | List AI drafts for a course | Implemented |
| `/api/ai/courses/:courseId/drafts/:draftId/review` | PATCH | Owner/Admin | Approve or reject a draft (human review gate) | Implemented |
| `/api/ai/courses/:courseId/chat` | POST | Enrolled student or Owner/Admin | Course-scoped RAG answer with citations and source IDs | Implemented |
| `/api/ai/courses/:courseId/chat/history` | GET/DELETE | Enrolled student or Owner/Admin | Read/delete own short chat history | Implemented |
| `/api/ai/courses/:courseId/chat/:messageId/report` | POST | Enrolled student or Owner/Admin | Report an assistant answer | Implemented |
| `/api/ai/search` | GET | Authenticated | Published-course keyword/hybrid fallback search | Implemented baseline |
| `/api/ai/recommendations` | GET | Student | Deterministic affinity recommendations | Implemented |

AI errors use the stable envelope with codes such as `AI_QUOTA_EXCEEDED`,
`AI_TIMEOUT`, `AI_MODERATION`, `AI_INVALID_OUTPUT`, `AI_NOT_CONFIGURED`,
`ENROLLMENT_REQUIRED`, and `FORBIDDEN`. Provider outages produce AI-route
errors only; no core LMS route depends on an AI provider call.
