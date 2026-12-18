# LMS Feature Architecture

## Purpose

This document evaluates the candidate LMS modules against the implementation
that exists in this repository. It is an architecture proposal, not a claim that
every proposed feature is already implemented.

The current stack is React/Vite/Tailwind on the client and Express/Mongoose on
the server, using MongoDB, JWT, Cloudinary, and Stripe. Preserve this stack and
add only capabilities supported by the resulting workflow.

## Executive Assessment

The highest-value MVP is:

1. A secure, role-based user system for students, instructors, and admins.
2. Draft and published courses with a structured curriculum.
3. Free or paid enrollment with server-side course access checks.
4. Cloud-hosted videos with resumable playback and lesson completion.
5. Student, instructor, and admin dashboards.
6. Assignments and quizzes for course assessment.
7. Course reviews, in-app notifications, and learning analytics.
8. Completion certificates after the course requirements are met.

Real-time forums, live classrooms, and RAG-based AI tutoring are valuable
extensions, but should follow stable course delivery and data models.

## Status Key

- **Existing**: Verified in the current repository.
- **Partial**: Some backend or frontend work exists.
- **Missing**: No verified implementation.
- **Deferred**: Suitable, but not required for the MVP.

## 1. User and Access Management

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Registration and login | Essential | Partial; JWT and bcrypt exist, but registration previously forced a limited role and validation was weak | P0 | Email validation, role rules | Low |
| RBAC | Essential | Partial middleware exists and must be applied consistently | P0 | JWT claims, permission middleware | Medium |
| Student, instructor, admin roles | Essential | Partial; admin UI/backend has begun, but role migration and lifecycle remain | P0 | User schema | Low |
| User profile | Essential | Missing | P1 | User entity, upload storage | Low |
| Account status and moderation | Essential | Partial backend support can disable users | P1 | Admin UI, login enforcement | Low |
| Password recovery | Essential for production | Missing | P0 | Email provider, reset tokens, audit log | Medium |
| Account security | Essential | Partial; password hashing exists, but MFA, rate limits, lockouts, and session management are missing | P0 | Redis or Mongo attempt records | Medium |

### Recommended Architecture

- Use short-lived access tokens and optional refresh-token rotation.
- Keep authorization in backend middleware, never in React route guards alone.
- Use permissions rather than hardcoding more role branches:
  `course:create`, `course:update`, `course:publish`, `content:view`,
  `submission:grade`, `user:moderate`, and `platform:analytics`.
- Store only public user fields in the frontend.
- Hash passwords with bcrypt or Argon2; never expose password fields.
- Password reset links must be short-lived, single-use, hashed, and revocable.

Primary implementation points:

- [Auth middleware](/D:/Web%20Development/LMS/server/middleware/auth-middleware.js)
- [User model](/D:/Web%20Development/LMS/server/models/User.js)
- [Auth controller](/D:/Web%20Development/LMS/server/controllers/auth-controller/index.js)

## 2. Administration

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Admin dashboard | Essential | Partial backend and frontend support exists | P1 | Admin analytics APIs | Medium |
| User management | Essential | Partial backend support exists | P1 | Profile/account status | Low |
| Instructor management | Essential | Missing dedicated workflow | P1 | User and verification state | Medium |
| Course approval/moderation | Essential for managed catalogs | Missing | P1 | Course status workflow | Medium |
| Category management | Essential | Categories are hardcoded in frontend configuration | P1 | Category entity | Low |
| Enrollment management | Important | Enrollment is implicit through purchases | P1 | Enrollment entity | Medium |
| Review moderation | Important | Backend review support is partial; moderation is missing | P2 | Review model, reports | Medium |
| Platform analytics | Important | Partial aggregates exist | P1 | Enrollments, orders, progress, audit events | Medium |
| System settings/audit logs | Important for production | Missing | P2 | Settings entity, append-only audit events | Medium |

### Recommended Workflows

1. Admin searches or filters users.
2. Admin changes role or account status.
3. Instructor submits a course for review.
4. Admin approves, rejects, or requests changes.
5. Audit event records actor, target, action, and timestamp.
6. Admin reviews platform metrics with a fixed date range.

Course approval should be a state transition:
`draft -> in_review -> changes_requested -> published -> archived`.

## 3. Course Management

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Create/edit course | Essential | Partial frontend/backend exists | P0 | Ownership checks, validation | Medium |
| Categories/tags | Essential | Hardcoded categories; tags missing | P1 | Category/tag entities | Low |
| Thumbnail/promotional content | Essential | Image field and Cloudinary upload exist | P1 | Media validation | Low |
| Pricing/free enrollment | Essential | Paid enrollment exists; explicit free courses missing | P0 | Enrollment and pricing rules | Medium |
| Approval workflow | Important | Missing | P1 | Course status and audit events | Medium |
| Curriculum | Essential | Nested lecture array exists | P0 | Module/lesson normalization | High |
| Modules and lessons | Essential for scale | Missing; current course curriculum is flat | P1 | Migration of lecture array | Medium |
| Prerequisites | Useful | Missing | P2 | Course and enrollment entities | Medium |
| Publish/archive | Essential | Partial boolean field exists | P1 | Status workflow | Low |

### Recommended Schema Evolution

Replace the flat `curriculum` array with explicit `Module` and `Lesson`
entities or equivalent embedded groups:

- Course: owner, status, category, tags, pricing, image, learning objectives.
- Module: course, title, order, visibility.
- Lesson: module, title, type, order, video, resources, free preview, required.
- CoursePrerequisite: course, prerequisite course.

Keep the existing `curriculum` field temporarily for migration compatibility,
but do not make it the canonical model for new API responses.

Primary implementation points:

- [Course model](/D:/Web%20Development/LMS/server/models/Course.js)
- [Instructor course controller](/D:/Web%20Development/LMS/server/controllers/instructor-controller/course-controller.js)
- [Course creation UI](/D:/Web%20Development/LMS/client/src/pages/instructor/add-new-course.jsx)

## 4. Video and Learning Content

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Video upload | Essential | Partial Cloudinary/Multer upload exists | P0 | Validation, temp cleanup | Medium |
| Scalable delivery | Essential | Cloudinary delivery exists; signed/private delivery is missing | P0 | Provider settings | Medium |
| Custom player | Essential | React Player plus custom controls exists | P1 | Player hardening | Medium |
| Playback controls | Essential | Partial controls exist | P1 | Testing across formats | Low |
| Resume playback | Essential | Missing persisted playback position | P1 | Playback position data | Medium |
| Lesson completion | Essential | Partial completion occurs only on full video progress | P0 | Explicit completion rule | Medium |
| Progress tracking | Essential | Partial course progress exists | P1 | Lecture/lesson IDs | Medium |
| Captions/subtitles | Essential for accessibility | Missing | P2 | Storage and player support | Medium |
| Downloadable resources | Essential | Missing | P1 | Resource storage, entitlement | Medium |
| Secure access | Essential | Missing; current media URLs are not enrollment-bound | P0 | Signed URLs, authorization | High |

### Recommended Architecture

1. Upload to Cloudinary or object storage with a restricted MIME allowlist.
2. Store provider public ID, status, duration, and output URLs separately.
3. Generate an authorized, expiring playback URL for enrolled users.
4. Publish only preview videos for public course pages.
5. Record playback position periodically and mark completion using a durable
   threshold or explicit “mark complete” action.
6. Remove local Multer temp files after upload or failure.

Avoid exposing Cloudinary secrets or accepting arbitrary public URLs from the
client. Prefer server-generated upload signatures and post-upload metadata
validation.

## 5. Student Experience

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Student dashboard | Essential | Partial course list exists | P1 | Analytics, continue-learning query | Medium |
| Course discovery | Essential | Basic catalog cards exist | P1 | Pagination, search, categories | Medium |
| Search/filter | Essential | Partial query filtering and sorting exists | P1 | Text indexes or search provider | Medium |
| Enrollment | Essential | Stripe Checkout purchase and free enrollment both exist | P0 | Enrollment entity | Medium |
| Learning progress | Essential | Partial progress exists | P0 | Lesson progress model | Medium |
| Continue learning | Essential | Not reliably implemented | P1 | Last playback position | Medium |
| Bookmarks/notes | Useful | Missing | P2 | Lesson entity, notes model | Medium |
| Learning history | Useful | Partial progress data | P2 | Activity events | Medium |
| Certificates | Valuable | Missing | P2 | Completion rules, verification | Medium |
| Notifications | Essential | Partial backend notification model exists | P1 | Notification events/UI | Medium |

### Recommended Student Dashboard

- Continue learning: latest active enrollment.
- Learning overview: in progress, completed, overdue work.
- Upcoming deadlines and recent grades.
- Recommended courses from category and completed-topic data.
- Unread notifications.

## 6. Instructor Experience

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Instructor dashboard | Essential | Partial revenue/student cards exist | P1 | Accurate enrollment analytics | Medium |
| Course management | Essential | Partial create/edit/list exists | P0 | Ownership and status workflow | Medium |
| Enrollment overview | Essential | Partial student arrays exist | P1 | Enrollment entity | Medium |
| Assignment creation | Essential | Partial backend support | P1 | Assignment UI | Medium |
| Quiz creation | Essential | Partial backend support | P1 | Quiz UI | Medium |
| Submission inbox | Essential | Partial data model | P1 | Submission UI | Medium |
| Grading/feedback | Essential | Partial backend support | P1 | Grade UI and notifications | Medium |
| Course analytics | Important | Basic estimated revenue exists | P1 | Progress and order data | Medium |
| Student performance | Important | Missing | P2 | Submissions, attempts, progress | High |

## 7. Assignments and Assessments

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Assignment creation | Essential | Partial backend support | P1 | Course owner authorization | Medium |
| Instructions/attachments | Essential | Instructions and file URL fields exist partially | P1 | Resource upload | Medium |
| Deadlines | Essential | Due-date field exists partially | P1 | Notification jobs | Low |
| File submission | Essential | Partial file URL field | P1 | Secure storage | Medium |
| Text submission | Essential | Partial text field | P1 | Validation | Low |
| Grading | Essential | Partial backend grade support | P1 | Grading UI | Medium |
| Feedback | Essential | Partial feedback field | P1 | UI and notification | Low |
| Resubmissions | Important | Submission update behavior exists partially | P2 | Attempt history | Medium |
| Quiz creation | Essential | Partial backend support | P1 | Quiz UI | Medium |
| MCQ/other questions | Essential | Only options and correct option are modeled currently | P1 | Question-type polymorphism | Medium |
| Automatic grading | Essential | Partial score calculation exists for quizzes | P1 | Quiz UI/results | Medium |
| Manual grading | Essential | Assignment grading exists partially | P1 | Grading UI | Medium |
| Attempts/time limits | Essential | Attempts and time limit fields exist partially | P1 | Server timers and attempt state | High |
| Results | Essential | Partial quiz return and assignment model | P1 | Results UI | Medium |

### Assessment Rules

- Calculate quiz results server-side; never accept a precomputed score.
- Treat attempt limits, time limits, and answer changes as server-enforced rules.
- Store multiple submission attempts for auditability.
- Prevent late submissions where required, unless instructor rules allow grace.
- Return visible results according to the quiz's release policy.

## 8. Reviews and Community

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Ratings | High | Partial backend review support | P2 | Enrollment verification | Low |
| Written reviews | High | Partial backend review support | P2 | Enrollment and moderation | Low |
| Review moderation | High | Missing | P2 | Report and audit entities | Medium |
| Questions and answers | Useful | Missing | P2 | Thread model | Medium |
| Discussions | Useful | Missing | P2 | Moderation, real-time optional | High |
| Student-instructor communication | Essential | Missing | P2 | Inbox/thread model | Medium |

Course reviews should require completed or verified enrollment, require a
unique user/course review, and be calculated through an aggregate rather than
stored on every course update.

Q&A can begin as asynchronous course threads. Real-time WebSockets should not
be introduced until polling or notification-based communication proves insufficient.

## 9. Notifications

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| In-app notifications | Essential | Partial notification model/backend | P1 | Frontend bell/list | Medium |
| Email notifications | Important | Missing | P1 | Email provider and templates | Medium |
| Enrollment | Essential | Missing event integration | P1 | Enrollment service | Low |
| Assignment deadlines | Important | Missing scheduler | P2 | Background jobs | Medium |
| Grading | Essential | Partial notification creation in backend grading | P1 | Notification UI | Low |
| Announcements | Useful | Missing | P2 | Audience and delivery model | Medium |

Use an event-driven notification service with templates. Initial events:

- `course.enrolled`
- `assignment.created`
- `assignment.due_soon`
- `submission.graded`
- `course.published`
- `account.disabled`
- `review.reported`

Email should be opt-out-aware and disabled for low-value events.

## 10. Certificates and Analytics

| Capability | Suitability | Current state | Priority | Dependencies | Complexity |
|---|---|---|---|---|---|
| Completion certificates | Valuable | Implemented (Phase 4) | P2 | Canonical completion policy | Medium |
| Certificate verification | Valuable | Implemented (Phase 4) | P2 | Unique verification ID/page | Medium |
| Student learning analytics | Essential | Implemented (Phase 4) | P1 | Canonical progress/activity | Medium |
| Instructor analytics | Important | Implemented (Phase 4) | P1 | Owned enrollments/progress/orders | Medium |
| Platform analytics | Important | Implemented (Phase 4) | P1 | Canonical aggregates/UTC trends | Medium |

Certificates are generated only after all required lessons and assessments are
complete. The canonical `Certificate` stores a unique verification ID, immutable
issue date, enrollment/user/course references, completion evidence, and template
version. Public verification is a minimal server projection. Certificates are
delivered as printable HTML; PDF generation should move through a queue only when
certificate volume or delivery requirements justify it (ADR-005, ADR-012).

Analytics use canonical `Enrollment`-bound progress and assessment records.
Funnels count a learner as started only when that specific enrollment has viewed
or completed a lesson; one learner's progress does not mark every enrollment in
the same course as started. An active learner is a distinct enrolled learner
with an enrollment, lesson-progress, assignment-submission, or submitted-quiz
event in the selected UTC date range. Date-only ranges include the full UTC end
date, and list responses have bounded page sizes.
The current schema has no optional-requirement flags, so all course lessons,
assignments, and quizzes are required; assignments need a canonical submission
and quizzes need a scored submitted attempt that meets the quiz's pass threshold.

## 11. Enrollment and Progress Data Model

The current duplicate representations for enrollment and progress create data
integrity risks:

- `StudentCourses`
- `Course.students`
- `Order`
- `CourseProgress`

The proposed canonical relationships are:

- `User 1:N Enrollment`
- `Course 1:N Enrollment`
- `Enrollment 1:N LessonProgress`
- `Course 1:N Module`
- `Module 1:N Lesson`
- `Course 1:N Assignment`
- `Course 1:N Quiz`
- `Course 1:N Review`
- `User 1:N Notification`

An enrollment record should own status, purchased/free source, purchase date,
and course access. Course `students` should become a derived or migration-only
view rather than a second source of truth.

## 12. API and Authorization Boundaries

Recommended API families:

- `/api/auth/*`
- `/api/users/*`
- `/api/admin/*`
- `/api/courses/*`
- `/api/enrollments/*`
- `/api/lessons/*`
- `/api/assignments/*`
- `/api/quizzes/*`
- `/api/reviews/*`
- `/api/notifications/*`
- `/api/analytics/*`

Every mutation should validate:

- Request shape and limits.
- Authenticated identity.
- Role or permission.
- Course ownership or enrollment.
- Target existence.
- State-transition validity.

Use consistent JSON responses:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  }
}
```

Errors should contain `success`, a stable `code`, an actionable `message`, and
field-level validation details where relevant.

## 13. Proposed Implementation Priority

### P0: Stabilize Delivery

- Complete password recovery and login security.
- Enforce JWT and role checks on every protected route.
- Standardize API validation and error responses.
- Make paid/free enrollment a real server-side workflow.
- Enforce enrollment before progress and media access.
- Replace untrusted client course prices with server-loaded course prices.
- Fix or remove hardcoded JWT secrets and unsafe media flows.

### P1: Complete Core LMS

- Course categories and structured modules/lessons.
- Publishing and moderation workflow.
- Student continue-learning dashboard.
- Secure uploads and resumable playback.
- Assignments, submissions, grading, and quiz attempts.
- In-app notifications and essential email notifications.
- Accurate instructor and student analytics.
- Pagination, search, loading, and empty states.

### P2: Quality and Differentiation

- Reviews and moderation.
- Notes, bookmarks, and learning history.
- Captions and downloadable resources.
- Certificates and public verification.
- Discussions and direct communication.
- Audit logs and system settings.
- Semantic search and AI assistance.

## 14. Explicitly Deferred Features

- Live classrooms/WebRTC: High operational complexity and limited value for the
  MVP unless synchronous teaching is a stated product requirement.
- Real-time discussions: Add after stable async Q&A and notification models.
- RAG tutoring: Requires document ingestion, embeddings, retrieval,
  citations, moderation, usage limits, and privacy controls.
- Advanced adaptive learning: Requires sufficient progress and assessment data.
- Instructor payouts: Add after payment provider, tax, and settlement requirements
  are modeled.
- Recommendation engine: Start with category-based rules; add ML only after
  meaningful interaction volume exists.

## 15. Production Readiness Dependencies

Before broad release, add:

- Environment-specific configuration validation.
- Centralized structured logging and request correlation IDs.
- Rate limits for auth and public mutating APIs.
- MongoDB indexes and migrations.
- Pagination and bounded queries.
- Background job infrastructure for email and certificate generation.
- Caching for public catalog queries and platform dashboards.
- API, integration, and end-to-end test suites.
- Backup, restore, and media retention procedures.
- Terms, privacy, retention, and content moderation policies.
