# Security Audit

## Security Summary

The repository includes basic bcrypt password hashing, JWT access tokens,
role fields, and partial authorization middleware. It does not yet provide
production-grade account recovery, session revocation, authorization on every
route, media entitlement, provider verification, or secure logging.

Phase 0 added environment/startup validation, active-user checks, stable API
errors, JWT user lookup, login throttling, protected route middleware, and
ObjectId validation. Phase 2 adds assessment ownership/enrollment enforcement,
server-calculated quiz results, answer-key filtering, and protected private
assignment files. Password recovery, refresh/revocation, and private course
video entitlement remain separate roadmap work.

## Authentication

| Finding | Risk | Evidence | Severity | Required mitigation |
|---|---|---|---|---|
| JWT fallback secret | Critical | Development fallback can be used if env is missing | Critical | Remove fallback outside development; startup validation |
| Plain JWT in sessionStorage | Account takeover if XSS succeeds | Axios reads token from session storage | High | Use short-lived token and secure HTTP-only refresh cookie |
| No refresh/revoke flow | Stolen tokens remain valid until expiry | Auth middleware only | High | Add refresh rotation and revocation |
| No password reset | Account recovery unsafe or unavailable | No reset routes/entity | High | Short-lived hashed reset tokens and rate limits |
| No login abuse control | Brute-force risk | No limiter/lockout | Critical | Rate limit login/reset and account lockout |
| Weak public registration validation | Email/password abuse | Partial controller validation | High | Strict schema and password policy |
| Account status not enforced everywhere | Disabled users may retain token access | Login checks status; token middleware may not | High | Check active status for sensitive routes or token revocation |

## Authorization

| Finding | Risk | Evidence | Severity | Mitigation |
|---|---|---|---|---|
| Some routes do not use auth middleware | Unauthorized read/write | Legacy route files | Critical | Apply middleware to every protected route |
| Client-supplied user IDs drive resources | Identity spoofing | Progress/order/student routes accept IDs | Critical | Use `req.user._id` for identity |
| Course ownership inconsistencies | Cross-instructor modification/deletion | Instructor routes/controllers | High | Centralized owner/admin guard |
| Enrollment not a canonical entity | Access rules can be bypassed | StudentCourses/Course.students/Orders | Critical | Add Enrollment and entitlement middleware |
| Public course details may expose drafts | Data visibility leak | Public course lookup | High | Published-only public query |
| Admin role promotion unrestricted by UI/API assumptions | Privilege escalation if endpoint abused | Admin update route | Critical | Restrict role update, audit, last-admin protection |

## Input and API Security

| Area | Risk | Required control |
|---|---|---|
| Request body | Prototype/schema misuse | Strict allowlist and schema validation |
| ObjectIds | Invalid or cross-resource references | Validate before database operation |
| Query strings | ReDoS/injection/filter injection | Whitelist filters/sorts and pagination limits |
| Error responses | Stack/implementation disclosure | Centralized sanitized errors |
| CORS | Cross-origin mutation | Exact configured origin and credentials |
| Rate limiting | Login/API abuse | Per-IP and per-user limits |
| Replay | Payment capture duplicate | Idempotency key/order state/provider verify |
| Logging | Secrets and PII | Structured sanitized logs |

## Payment Security

- Use server-loaded course price and course owner.
- Verify Stripe Checkout `payment_status`, session metadata, and original order amount.
- Add capture idempotency before marking paid.
- Do not trust client `orderStatus`, `paymentStatus`, or `coursePricing`.
- Bind order to authenticated user.
- Add provider callback and amount/currency verification.
- Log sanitized payment order IDs only.

## Media Security

- Restrict upload MIME and size.
- Remove local temp files after success/failure.
- Verify Cloudinary public ID belongs to course owner.
- Do not expose paid media as permanently public.
- Use signed/expiring playback URLs.
- Preview only explicit free-preview lessons.
- Validate assignment/download resource permissions.
- Consider malware scanning for production document uploads.

### Phase 2 Assessment Security Evidence

- Every assessment route runs JWT authentication; authoring and grading require
  instructor/admin role plus course ownership.
- Student assignment reads/submissions and quiz starts/submissions require a
  canonical active/completed Enrollment. Student IDs are always derived from
  `req.user._id`.
- Assignment text/file payloads are size/type bounded. Uploaded documents use
  Cloudinary `raw` + `authenticated` delivery; the API issues a five-minute
  private download URL only to an enrolled student or authorized course owner.
- Submission files are tied to the uploader and assignment. Another student
  cannot attach a client-supplied file ID or read another student's submission.
- Quiz `correctOption` values are removed from student-facing quiz data.
  Correctness, score, maximum score, timing, and attempt number are determined
  from server-owned quiz/attempt records.
- Instructor-held quiz results remain hidden until an owner/admin explicitly
  releases them; after-due results remain hidden until the configured deadline.
- Attempt count and unique compound indexes prevent replayed numbered attempts;
  a duplicate concurrent write returns a conflict rather than a success-shaped
  response.
- Instructor course analytics use canonical Enrollment and assessment records,
  not client-provided student lists.
- Completion funnel starts are matched by canonical enrollment ID so one
  student's activity cannot inflate other students' course progress.
- Active learner aggregates count distinct users with a canonical enrollment,
  progress update, submitted assignment, or submitted quiz event in range.
- Student analytics derives identity from the JWT and never accepts a query
  `userId`; instructor analytics ignores query `instructorId` unless the caller
  is an admin. Course analytics checks ownership before returning data.
- Analytics revenue is summed only from confirmed, non-refunded `Order` records;
  `Course.students` is never used for enrollment or revenue totals.
- Public certificate verification exposes only verification ID, validity,
  course title snapshot, issue date, and template version. Learner identity,
  email, grades, evidence, and submissions are excluded by an explicit server
  projection.
- Certificates are immutable after issuance (unique verification ID,
  enrollment ID, and `(userId, courseId)` indexes); only server status changes
  are permitted.
- Public catalog/details projections omit student PII and module internals, and
  include lesson media/content only for explicit free previews. Enrolled users
  can receive course lesson URLs after a canonical Enrollment check.

### Remaining Risks / Runtime Checks

- Authenticated Cloudinary upload and `private_download_url` expiration must be
  confirmed using a provider sandbox; local tests do not establish provider
  access semantics.
- The legacy embedded assignment/quiz arrays remain in MongoDB until the
  backfill is run and reconciled. Legacy `fileUrl` values are preserved as
  `legacyFileUrl` and may still be public URLs.
- Current course video uploads/player URLs are still not entitlement-signed;
  LMS-06 remains incomplete. The Phase 2 assignment file controls do not solve
  private video delivery.
- MongoDB-backed authorization, deadline races, duplicate writes, actual
  cross-user access attempts, and browser behavior need integration/runtime
  verification before production.

## Data Privacy

Data that requires protection:

- Password hashes.
- Email and username.
- Purchased course/order details.
- Student submissions and grades.
- Learning progress.
- Notifications.
- AI prompts/chat history.
- Uploaded course and assignment documents.

Required controls:

- Minimize provider payloads.
- No secrets or JWT values in logs.
- Provider no-training terms when available.
- Data retention/deletion policy.
- Chat and AI source access by enrollment.
- Public certificate data is minimal by server projection, not client filtering.

## Role Security

| Role | Required permissions |
|---|---|
| Student | Read published courses, enroll, view enrolled content, submit own work |
| Instructor | Manage own courses/media, manage own assessments, grade own submissions |
| Admin | User/course moderation and platform analytics with audit trail |

The frontend is not the security boundary. Every API must enforce these rules.

## Phase 3 Security Evidence

- Admin user management enforces allowlisted roles, last-active-admin protection, and self-disable/self-demote protection. Role/status/verification changes create AuditEvent records.
- Course moderation uses explicit server-side transitions. Admin moderation actions store actor/reason/timestamp and emit notifications; instructors cannot directly publish.
- Review creation requires authenticated student identity and canonical enrollment; one review per course/student is enforced by unique index and conflict handling. Reported/rejected reviews are moderation-controlled; public listing returns visible reviews.
- Discussion endpoints require authenticated access and verify course owner/enrollment before reads/writes/reports; thread/message course IDs are checked to prevent cross-course access.
- Notifications are always queried/mutated by req.user._id; mark-read updates only the owner record.
- Email delivery is opt-out-aware (emailNotificationsEnabled) and uses a provider adapter boundary. Delivery failures are caught/logged and do not fail core LMS actions.
- Remaining verification: MongoDB-backed integration tests for admin/audit/review/discussion/notification ownership and real SMTP/provider behavior.

## Recommended Security Middleware

- `authenticate`
- `authorize(...permissions)`
- `validate(schema)`
- `requireCourseOwner`
- `requireEnrollment`
- `requirePublishedCourse`
- `requireNotDisabled`
- `rateLimit`
- `auditMutation`

## Security Test Cases

## Phase 1 Security Evidence

- Enrollment is canonical and unique per user/course.
- Progress reads and mutations require an active/completed Enrollment.
- Lesson IDs are validated against the course curriculum.
- Course and student APIs derive identity from `req.user`.
- Free enrollment rejects paid courses and draft/unpublished courses.
- Public catalog and detail queries exclude unpublished courses unless owner/admin.
- Payment capture has a replay guard and updates Enrollment before legacy mirrors.
- Media deletion verifies course ownership before provider deletion.

1. Student cannot access another student progress.
2. Student cannot view non-preview lesson media.
3. Student cannot grade assignment or inspect correct quiz answers.
4. Instructor cannot edit another instructor course.
5. Instructor cannot view another instructor course submissions.
6. Admin-only route rejects student/instructor.
7. Capturing same order twice does not duplicate enrollment.
8. Capturing another user's order returns 403.
9. Disabled user cannot refresh or access sensitive data.
10. Invalid/oversized upload is rejected.
11. XSS/prompt-injection content cannot become system instructions.
12. Audit event exists for role/status/course moderation changes.

## Phase 5 Security Evidence

- Provider credentials are read only from server environment configuration; no
  API key, provider secret, raw prompt, or hidden system instruction is returned
  by an API or included in React bundles.
- All `/api/ai` routes require JWT authentication. Instructor generation and
  ingestion require instructor/admin role plus course ownership; student chat
  requires canonical Enrollment and a published/available course.
- RAG retrieval is filtered by requested `courseId`, active indexed resources,
  published visibility, and active chunks, preventing cross-course or private
  resource retrieval. Optional `lessonId` is applied as an additional filter.
- AI-generated course content is always stored as `AiDraft(status="draft")`.
  Only an owner/admin review action changes draft status; there is no route that
  converts AI output directly into published Course modules/lessons,
  assignments, or quizzes.
- Provider errors are mapped to stable codes (`AI_TIMEOUT`,
  `AI_PROVIDER_QUOTA`, `AI_MODERATION`, `AI_INVALID_OUTPUT`, etc.). Error text
  is redacted for API keys and bearer tokens. Provider failures are isolated to
  AI routes; core LMS routes do not call the provider.
- Usage and cost metadata are persisted in `AiUsage`, including quota-exceeded
  events. Structured output is schema-validated before persistence.
- Chat history is scoped by `courseId + userId`; users can delete their own
  history and report their own assistant messages. Assessment-answer requests
  are refused and retrieved course content is treated as untrusted data rather
  than instructions.
- Automated tests cover unauthenticated AI routes, provider timeout/quota/
  moderation/invalid JSON, secret redaction, prompt-injection detection, chunk
  metadata/citations, and quota auditing.

### Additional AI Runtime Checks

- Use a dedicated low-cost provider key and budget before enabling live generation.
- Verify live provider no-training/data-retention terms and moderation behavior.
- Verify Mongo-backed cross-course retrieval isolation with real indexed chunks.
- Confirm browser behavior for draft review, insufficient-context messages,
  quota/timeout states, and chat reporting.
