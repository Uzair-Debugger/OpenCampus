# Testing Strategy

## Test Levels

### Unit

- Auth/password validation.
- JWT and authorization middleware.
- Course status transitions.
- Payment amount and currency calculations.
- Quiz scoring.
- Grade boundaries.
- Certificate eligibility and duplicate issuance.
- Canonical analytics date ranges, pagination, revenue reconciliation, and UTC trends.
- Enrollment-bound completion funnels and distinct active-learner event counting.
- Public certificate verification projection.
- Search/filter helpers.

### Integration

- Express route + MongoDB.
- Authentication and role middleware.
- Course ownership.
- Enrollment/payment.
- Progress and media entitlement.
- Submission/grading.
- Notification creation.
- Admin updates and audit events.

### API

Use Supertest or an equivalent HTTP test client only when dependencies are added.
Test status, response shape, validation, authorization, and pagination.

### Frontend

Use Vitest/React Testing Library or an equivalent modern React stack. Test:

- Auth forms.
- Route guards.
- Loading/error/empty states.
- Course filters.
- Curriculum editor.
- Payment/create order UI.
- Progress/lesson selection.
- Assignment and quiz forms.
- Phase 4 loading/error/empty states for student, instructor, and platform analytics.
- Private certificate list/view and public verification form/result states.

### End-to-End

Use Playwright or a similar browser runner. Test critical role workflows with
separate browser contexts.

## Critical User Workflows

### Student Registration and Learning

1. Register as student.
2. Log in.
3. Browse published courses.
4. View a preview.
5. Enroll/free or complete a Stripe Checkout test-mode purchase.
6. Start course.
7. Resume lesson.
8. Complete lesson.
9. Submit/complete quiz or assignment.
10. See progress and notification.

### Instructor Workflow

1. Register/login as instructor.
2. Create draft course.
3. Upload image/video.
4. Add curriculum.
5. Submit/publish according to policy.
6. Create assignment/quiz.
7. Review student submissions.
8. Grade and notify student.

### Admin Workflow

1. Log in as admin.
2. Search/disable user.
3. Change role safely.
4. Review course.
5. Approve/reject/archive.
6. Inspect audit log.
7. View platform analytics.

## Authorization Test Matrix

| Resource/action | Guest | Student | Owner Instructor | Other Instructor | Admin |
|---|---|---|---|---|---|
| Published course read | Allow | Allow | Allow | Allow | Allow |
| Draft course read | Deny | Deny | Allow | Deny | Allow |
| Course edit/delete | Deny | Deny | Allow | Deny | Allow |
| Paid lesson media | Preview only | Enrolled only | Allow owner | Deny | Allow |
| Own progress | Deny | Allow | N/A | N/A | Audit only |
| Submission grade | Deny | Deny | Own course only | Deny | Allow |
| Role/status update | Deny | Deny | Deny | Deny | Allow |
| Student analytics | Deny | Own only | N/A | N/A | Audit only |
| Course/instructor analytics | Deny | Deny | Own courses only | Deny | Allow |
| Platform analytics | Deny | Deny | Deny | Deny | Allow |
| Own certificate detail | Deny | Allow | N/A | N/A | Audit only |
| Public certificate verification | Allow (minimal metadata only) | Allow | Allow | Allow | Allow |

## Provider Test Strategy

- Cloudinary: use sandbox/test credentials or mocked uploader responses.
- Stripe: use test-mode Checkout sessions, signed webhook events via Stripe CLI, and local mocks for CI.
- Email: use local fake transport or provider sandbox.
- AI: mock provider responses and test schema/rate-limit handling.

Runtime verification should never use real student, production payment, or
production media credentials.

## Database Test Strategy

- Dedicated test database or MongoDB ephemeral container.
- Clean database before each suite.
- Seed users/courses/enrollments deterministically.
- Avoid tests that depend on the existing developer MongoDB.
- Test ObjectId and no-String-ID migration behavior.

## Regression Testing

Run:

- Build/lint on every frontend change.
- Server syntax and unit tests on every backend change.
- Integration suite for auth/course/enrollment/payment.
- E2E suite for critical workflows before release.

## Current Test Status

- Backend Node tests (83 passing) cover authentication/authorization middleware,
  assessment service validation/scoring/result privacy, Mongoose schema/index
  validation, and unauthenticated assessment endpoint rejection.
- Phase 4 automated tests cover UTC date-only ranges, inclusive end-of-day
  boundaries, bounded pagination, revenue reconciliation, owned-course order
  scoping, enrollment-bound funnel counts, active-learner range boundaries,
  consistent trend/grade definitions, student/instructor/admin
  metric authorization, certificate eligibility edge cases, duplicate issuance,
  certificate immutability indexes, and minimal public verification privacy.
- Frontend tests: absent; the Phase 4 production build passes, while browser
  review remains pending.
- MongoDB-backed API integration tests: absent; no isolated database runner or
  fixture setup is currently installed.
- E2E tests: absent.
- Database fixture strategy: absent.
- Payment/provider sandbox verification: runtime required.

## Phase 2 Focused Coverage

Automated coverage added:

- Assignment field/deadline/attempt-policy validation.
- Quiz question structure, supported types, point boundaries, and time limit.
- Server-side score calculation, missing/invalid answer rejection, and quiz
  result-release behavior.
- Student quiz projection excludes `correctOption` and stored attempts.
- Unique numbered `Submission` and `QuizAttempt` model indexes.
- Required private assignment-file ownership/provider metadata.
- Mocked Cloudinary calls verify authenticated raw upload, signed download URL
  options/expiry, and authenticated raw deletion without provider credentials.
- Unauthenticated requests to assignment create/submit, quiz create/start, and
  submission grading endpoints receive `401`.

Still required with a dedicated MongoDB test database and Cloudinary mock:

- Owner/non-owner create/edit/grade, student enrollment and cross-student file
  isolation, deadline/time-boundary races, duplicate attempts, attempt limits,
  grade limits, and notification behavior.
- Live provider authenticated raw upload, signed download URL expiry, provider
  failure cleanup, and MIME/file content validation.
- Idempotent backfill counts and grade reconciliation using representative
  legacy records.
- Browser verification of draft/publish/archive, course module editing,
  instructor inbox/grading, student resubmission, timed quiz, and released
  result states.

## Phase 5 Focused Coverage

Automated coverage added:

- Provider adapter JSON schema validation, invalid JSON rejection, timeout,
  quota classification and retry, moderation mapping, and secret redaction.
- AI routes reject unauthenticated chat/history/generation/search requests
  before any provider call.
- Prompt-injection phrase detection, chunk offset/hash preservation, and source
  citation metadata completeness.
- Draft schema fields for course/source/owner traceability and review status.
- Quota events are recorded before provider work and include `quota_exceeded`
  status in `AiUsage`.

Still required with a dedicated MongoDB test database and provider sandbox:

- Owner/non-owner instructor generation and review attempts.
- Student enrollment and cross-course retrieval isolation with real indexed
  chunks, including unpublished/deleted resource exclusion.
- Full RAG answer citation completeness from provider output.
- Live provider quota, moderation, timeout, and retry behavior.
- Browser verification of AI loading/error/quota/moderation states, draft
  review, chat reporting, and insufficient-context messaging.
