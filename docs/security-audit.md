# Security Audit

## Security Summary

The repository includes basic bcrypt password hashing, JWT access tokens,
role fields, and partial authorization middleware. It does not yet provide
production-grade account recovery, session revocation, authorization on every
route, media entitlement, provider verification, or secure logging.

Phase 0 adds environment/startup validation, active-user checks, stable API
errors, JWT user lookup, login throttling, protected route middleware, and
ObjectId validation. Password recovery, refresh/revocation, and private media
entitlement remain separate roadmap work.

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
- Verify PayPal payment status and original order amount.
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
- Public certificate data should be minimal.

## Role Security

| Role | Required permissions |
|---|---|
| Student | Read published courses, enroll, view enrolled content, submit own work |
| Instructor | Manage own courses/media, manage own assessments, grade own submissions |
| Admin | User/course moderation and platform analytics with audit trail |

The frontend is not the security boundary. Every API must enforce these rules.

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
