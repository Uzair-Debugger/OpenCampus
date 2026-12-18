# LMS Architecture

## 1. Architectural Summary

The repository is a React/Express/MongoDB application using:

- React 18, Vite, React Router, Tailwind, Radix UI, and React Context.
- Node.js and Express.
- MongoDB and Mongoose.
- JWT bearer authentication and bcrypt password hashing.
- Cloudinary for media.
- Stripe Checkout for course purchases.
- React Player for lesson playback.

These technologies are appropriate for the current portfolio/MVP scope.
Incremental improvements are preferred over replacing the stack.

## 2. Current Architecture

```mermaid
flowchart LR
    Browser[React + Vite] -->|Axios + JWT| API[Express API]
    API --> Auth[JWT Middleware]
    API --> Courses[Course Controllers]
    API --> Orders[Stripe Checkout Controllers]
    API --> Progress[Progress Controllers]
    API --> Admin[Admin APIs]
    API --> Learning[Learning/APIs]
    Courses --> Mongo[(MongoDB)]
    Orders --> Mongo
    Progress --> Mongo
    Admin --> Mongo
    Learning --> Mongo
    API --> Cloudinary[Cloudinary]
    API --> Stripe[Stripe Checkout + Webhooks]
```

Current organization:

- Frontend pages and components are under `client/src`.
- Authentication, instructor, and student state use React Context.
- Express routes directly load controller or route logic.
- Mongoose models mix embedded and referenced data.
- Stripe and Cloudinary are integrated through helper modules.
- Cross-cutting concerns are not yet centralized.
- Phase 2 keeps course modules/lessons embedded in `Course`, while assignment
  submissions, quiz attempts, and private assignment file metadata use
  dedicated collections.

Primary files:

- [Frontend application](/D:/Web%20Development/LMS/client/src/App.jsx)
- [Backend entry point](/D:/Web%20Development/LMS/server/server.js)
- [Authentication middleware](/D:/Web%20Development/LMS/server/middleware/auth-middleware.js)
- [Cloudinary helper](/D:/Web%20Development/LMS/server/helpers/cloudinary.js)
- [Stripe helper](/D:/Web%20Development/LMS/server/helpers/stripe.js)

## 3. Frontend Architecture

### Recommended Organization

Preserve React and React Context until context becomes difficult to maintain.
The following organization reduces feature coupling:

```text
client/src/
  app/                  Router, providers, guards
  features/
    auth/
    catalog/
    instructor/
    learning/
    assignments/
    quizzes/
    reviews/
    notifications/
    admin/
  components/
  lib/
  services/
  config/
```

Each feature should contain its pages, components, hooks, API calls, and types
or schemas where applicable.

### State Strategy

- React Context: user identity and a small set of global preferences.
- Feature state: local component state or a feature-specific context.
- Server state: React Query or the existing Axios services with caching.
- Session storage: only non-sensitive UI state or an access token if refresh
  storage is otherwise unavailable. Prefer secure HTTP-only cookies for refresh
  tokens in a production browser deployment.

React Query is a justified addition only after server APIs need caching,
invalidation, retries, and background refresh. It should not be introduced
merely to replace existing Context state.

### Routing

Use route groups or layout routes for guest, student, instructor, and admin
areas:

- Guest and public catalog routes.
- Auth routes.
- Student learning routes.
- Instructor course-management routes.
- Admin routes.

Keep route guards as UX protection only. Every mutation and sensitive read must
also be authorized on the backend.

### UI Resilience

Standardize each feature with:

- Loading skeleton.
- Empty state.
- Error state with retry.
- Success feedback.
- Disabled/in-progress submission state.
- Accessible labels and keyboard interactions.

## 4. Backend Architecture

### Recommended Incremental Structure

Express remains suitable. Add a thin service layer instead of expanding every
controller with database and provider logic:

```text
server/
  routes/
  controllers/
  services/
  repositories/
  middleware/
  models/
  validators/
  jobs/
  helpers/
  test/
```

Responsibilities:

- Routes: HTTP mapping and middleware.
- Controllers: HTTP request/response and orchestration.
- Services: enrollment, grading, course status, and notification workflows.
- Repositories: optional for complex queries; Mongoose remains the data adapter.
- Middleware: authentication, authorization, validation, and rate limiting.
- Jobs: email, indexing, certificate generation, and due-date notifications.

Do not introduce a microservice architecture. The data relationships and
product surface remain coherent in one Express application until independent
scaling or teams become necessary.

### API Conventions

Use a consistent success response:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0
  }
}
```

Use a consistent error response:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "One or more fields are invalid",
  "details": [
    {
      "field": "title",
      "message": "Title is required"
    }
  ]
}
```

Use status codes consistently:

- `400` invalid input.
- `401` missing or invalid authentication.
- `403` authenticated but unauthorized.
- `404` resource absent or inaccessible.
- `409` state or uniqueness conflict.
- `422` semantically invalid state.
- `429` rate limit exceeded.
- `500` unexpected server failure.

Normalize ObjectId parameters and paginate list APIs. Use cursor pagination for
activity feeds and offset pagination for manageable admin tables.

### Validation

Add request schemas for mutating endpoints. Zod or Joi can be considered later,
but avoid introducing two validation systems. Validate at HTTP boundaries and
also enforce invariants in services and Mongoose schemas.

Validation must cover:

- Required fields and string limits.
- Numeric ranges.
- ObjectIds.
- Role and ownership.
- Course and enrollment state.
- Uploaded file type and size.
- State-transition legality.

### Phase 2 Assessment Flow

```mermaid
sequenceDiagram
    participant UI as React assessment UI
    participant API as Express /api
    participant DB as MongoDB
    participant Media as Cloudinary
    UI->>API: Authenticated authoring/submission request
    API->>DB: Verify current user, course owner or Enrollment
    API->>DB: Persist Assignment/Submission or Quiz/QuizAttempt
    API->>Media: Upload private raw file (optional)
    Media-->>API: Authenticated asset ID and metadata
    API->>DB: Persist owner-scoped AssignmentFile reference
    UI->>API: Request file download URL
    API->>DB: Verify course access and file relationship
    API-->>UI: Five-minute signed download URL
```

Assignments and quizzes remain in the existing Express application. The
service-level rules live in `server/services/assessment-service.js`; route
handlers derive actor identity from JWT middleware. MongoDB-backed transactions
are not currently required for normal submission writes; unique attempt indexes
and explicit conflict responses prevent duplicate numbered attempts.

## 5. Database Design Improvements

Preserve MongoDB and Mongoose unless relational transactions become a dominant
requirement. MongoDB is suitable for the current nested course, quiz, and
progress structures.

### Canonical Entities

Create canonical models for:

- `User`
- `Course`
- `Module`
- `Lesson`
- `Enrollment`
- `CourseProgress`
- `LessonProgress`
- `Assignment`
- `Submission`
- `Quiz`
- `QuizAttempt`
- `Review`
- `Notification`
- `Certificate`
- `AuditEvent`
- `Category`

`Certificate` and the canonical entities described in the implementation
evidence below are implemented. The remaining names are recommended boundaries
and should not be assumed to exist until implemented.

### Phase 4 Analytics and Certificate Boundaries

- Analytics read `Enrollment`, confirmed `Order`, `LessonProgress`, `Submission`,
  `QuizAttempt`, `Course`, and `Notification`; `Course.students` is not a
  canonical metric source.
- A started funnel stage is tied to the same `Enrollment` as its
  `LessonProgress`, preventing course-level activity from inflating learner
  counts.
- Active learners are distinct users with an enrollment, progress update,
  submitted assignment, or submitted quiz event in the requested UTC range.
- Student analytics is JWT-self-scoped; instructor analytics is scoped by
  `Course.instructorId`; platform aggregates are admin-only.
- Certificates are private to the issuing student except for a public
  verification projection containing only verification ID, validity, course
  title snapshot, issue date, and template version. Issue-time data is immutable.

### Remove Duplicate Sources of Truth

The current system stores enrollment data in several places:

- `StudentCourses`
- `Course.students`
- `Order`
- `CourseProgress`

Use `Enrollment` as the canonical access record. Derive course student counts
and admin reports from it. Keep `StudentCourses` and `Course.students` only as
temporary migration compatibility fields until all consumers move.

### Course Structure

Replace or gradually migrate the flat `curriculum` array:

```mermaid
erDiagram
    COURSE ||--o{ MODULE : contains
    MODULE ||--o{ LESSON : contains
    USER ||--o{ ENROLLMENT : creates
    COURSE ||--o{ ENROLLMENT : has
    ENROLLMENT ||--o{ LESSON_PROGRESS : tracks
    LESSON ||--o{ LESSON_PROGRESS : has
    COURSE ||--o{ ASSIGNMENT : includes
    ASSIGNMENT ||--o{ SUBMISSION : receives
    COURSE ||--o{ QUIZ : includes
    QUIZ ||--o{ QUIZ_ATTEMPT : records
    COURSE ||--o{ REVIEW : receives
```

### Recommended Indexes

- `users.userEmail` unique.
- `courses.instructorId`, `courses.isPublised`, and category/level/language.
- Compound catalog index for published category, level, language, and pricing.
- `enrollments.userId + courseId` unique.
- `lessonProgress.enrollmentId + lessonId` unique.
- `assignments.courseId + dueAt`.
- `quiz.attempts.studentId + submittedAt`.
- `reviews.courseId + studentId` unique.
- `notifications.userId + createdAt`.
- `auditEvents.createdAt`, actor, and target.

### Migration Strategy

1. Deploy optional fields and indexes.
2. Backfill canonical enrollment records from confirmed orders.
3. Backfill confirmed progress records.
4. Update reads to prefer canonical records.
5. Migrate writes.
6. Verify counts and user access.
7. Remove obsolete fields after a rollback window.

No destructive migration should run before a backup and a rollback script.

## 6. Authentication and Authorization

### Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant C as React Client
    participant A as Auth API
    participant DB as MongoDB

    U->>C: Submit credentials
    C->>A: POST login
    A->>DB: Verify normalized email and password
    DB-->>A: User
    A-->>C: Access token; optional refresh token
    C->>A: Bearer access token
    A-->>C: Authorized response
```

Recommended:

- Environment-backed JWT secret with startup validation.
- Short-lived access tokens.
- HTTP-only, secure, SameSite refresh cookies if browser refresh support is
  needed.
- Token family revocation on password change or suspicious refresh reuse.
- Account status checked on login and sensitive refresh.
- Password reset via hashed, single-use, short-lived tokens.
- Login and reset rate limits.

The existing `sessionStorage` access-token approach is acceptable for a local
portfolio MVP but is not the strongest browser deployment model.

### Authorization Flow

Every request should pass:

1. Authentication middleware.
2. Role or permission middleware.
3. Resource ownership or enrollment checks.
4. State-transition validation.

Recommended roles:

- `student`
- `instructor`
- `admin`

Recommended permissions are preferable to adding role branches:

- `course:create`
- `course:update`
- `course:publish`
- `course:moderate`
- `lesson:view`
- `submission:create`
- `submission:grade`
- `user:moderate`
- `platform:analytics`

Frontend route guards provide navigation only. They cannot enforce authorization.

## 7. Video Storage and Streaming

### Current State

Cloudinary and React Player are currently present. Uploads use Multer temp
directories and general public URLs. Server and client also need stronger
cleanup and entitlement handling.

### Recommended Architecture

```mermaid
flowchart LR
    I[Instructor] -->|Signed Upload| UP[Upload Provider]
    UP --> MS[Media Metadata]
    MS --> API[Express API]
    S[Student] --> API
    API -->|Enrollment Check| URL[Signed Playback URL]
    URL --> CDN[Cloudinary/CDN]
```

Keep Cloudinary unless a specific need requires moving providers. It supports
adaptive delivery and a CDN suitable for the current application.

Recommended additions:

- Server-generated signed upload or direct upload flow.
- Strict resource and file-size validation.
- Cloudinary public ID and status stored in MongoDB.
- Expiring signed playback URLs for paid course lessons.
- Public preview URLs only for explicitly marked free previews.
- Playback position persisted per lesson.
- Cleanup of failed or deleted media.

Do not accept arbitrary client video URLs as the only upload verification.
Validate MIME type, Cloudinary response, duration, and expected course ownership.

### Resume and Completion

Store:

- Enrollment ID.
- Lesson ID.
- Last position.
- Last updated time.
- Completed state and completion time.

Mark completion with an explicit threshold or student action. Avoid marking a
lesson complete merely when the player state object exists or the previous
array length happens to match.

## 8. File Upload Architecture

Keep Multer for the existing Express API, but improve it incrementally:

- Memory or temp storage with known limits.
- MIME allowlist.
- Maximum file size by resource type.
- Virus/malware scanning for production if document uploads are enabled.
- Server-generated provider upload signatures.
- Post-upload ownership and checksum verification.
- Temp file cleanup in success and failure paths.
- Separate image, video, assignment, and document upload limits.

Assignment files may require private object storage rather than public
Cloudinary URLs. This is a reason to add provider abstraction later.

## 9. Background Jobs and Queues

Use background jobs only for operations that are slow or retryable:

- Email notifications.
- Assignment deadline reminders.
- Certificate PDF generation.
- AI document ingestion.
- Embedding generation.
- Video processing callbacks.
- Analytics rollups.

For a small deployment, an existing MongoDB collection as a simple job queue can
work initially. BullMQ/Redis or a managed queue is justified when:

- Job volume becomes high.
- Retries and scheduling become complex.
- Multiple workers are needed.
- Delivery guarantees must be stronger.

Do not add Redis only to run a few email messages.

## 10. Caching Strategy

Start with HTTP cache headers and short-lived in-memory caching for non-sensitive
public catalog pages. Add Redis only when:

- Shared caching across multiple server instances is required.
- Rate limits and refresh-token families need coordination.
- Public catalog queries become expensive.
- Distributed notification or job locking is required.

Cache:

- Public course list and details for short TTL.
- Category counts.
- Platform dashboard aggregates.
- AI summaries and completed embedding work.

Invalidate on:

- Course publish/update/delete.
- Enrollment changes.
- Review changes.
- Permission or account changes.

Never cache protected progress or user-specific data through a public CDN.

## 11. AI/RAG Architecture

AI work should remain behind server APIs and provider adapters.

```mermaid
flowchart LR
    Upload[Learning Resource] --> Extract[Text Extraction]
    Extract --> Chunk[Chunking]
    Chunk --> Embed[Embedding Service]
    Embed --> Vector[(Vector Index)]
    Chat[Student Chat] --> Auth[Enrollment Check]
    Auth --> Retrieve[Retriever]
    Retrieve --> Vector
    Retrieve --> Prompt[Prompt Builder]
    Prompt --> LLM[AI Provider]
    LLM --> Response[Cited Answer]
```

Begin with:

- Lesson summarization.
- Instructor quiz drafts.
- Instructor outline/assignment drafts.

Add RAG after resource ingestion and entitlement are reliable:

- Course assistant.
- Study assistant.
- Flashcards.
- Semantic search.

Keep a provider adapter interface so provider credentials and SDKs remain
server-side and can change without rebuilding React.

Required controls:

- Server-side enrollment or ownership.
- Chunk visibility metadata.
- Citation/source IDs.
- Token limits and quotas.
- Provider timeout and retry.
- Schema validation.
- AI usage logs.
- Human approval for published AI content.
- Prompt-injection defenses for uploaded text.
- Provider outage fallback to core LMS features.

## 12. Logging and Monitoring

Do not leave `console.log` as the only diagnostics mechanism.

Add:

- Structured JSON logs.
- Request correlation IDs.
- Error class and HTTP status.
- Provider and media-operation identifiers.
- Authentication failure counters.
- Upload duration and failure counters.
- Payment capture verification logs.
- AI usage and latency logs.

Do not log:

- Passwords or reset tokens.
- JWT values.
- Stripe secret keys, webhook secrets, or full payment credentials.
- Cloudinary API secrets.
- Full personal or student submissions.
- Raw AI provider prompts containing private data.

Use a hosted APM or managed logging provider only after baseline structured
logging is available.

## 13. Testing Strategy

### Unit Tests

Cover:

- Password validation and hashing.
- JWT and authorization middleware.
- Course state transitions.
- Progress completion.
- Grade calculation.
- Quiz scoring.
- Certificate eligibility.
- Pricing and free enrollment rules.

### Integration Tests

Use MongoDB test containers or a dedicated ephemeral MongoDB instance.

Cover:

- Register/login/check-auth.
- Instructor course ownership.
- Publish and catalog visibility.
- Enrollment and access.
- Upload and deletion metadata.
- Submission and grading.
- Admin role actions.

### API Tests

Test status, shape, validation, authorization, and pagination for every mutation.

### Frontend Tests

Add component tests for:

- Auth forms.
- Route guards.
- Course catalog filters.
- Curriculum editor.
- Assignment and quiz forms.
- Notification states.

### End-to-End Tests

Run critical workflows:

1. Register student.
2. Browse published course.
3. Enroll.
4. Play preview and lesson.
5. Mark progress.
6. Submit assignment.
7. Grade and receive notification.
8. Complete course.

Add instructor and admin scenarios in separate browser contexts.

Mock Stripe sessions/webhooks and Cloudinary in automated tests; verify callback/security behavior
with provider test mode separately.

## 14. Deployment Architecture

A simple MVP deployment can remain:

- Static React build on VNet/static hosting.
- Express API on a Node host or container.
- MongoDB Atlas or managed MongoDB.
- Cloudinary for media.
- Stripe test-mode or production credentials and webhook signing secret.

```mermaid
flowchart LR
    Browser[Browser] --> CDN[Frontend CDN/Host]
    Browser --> LB[HTTPS API Endpoint]
    LB --> API[Express Instances]
    API --> Mongo[(Managed MongoDB)]
    API --> Media[(Cloudinary/CDN)]
    API --> Pay[Stripe]
    API --> Email[Email Provider]
```

Use environment variables for all providers and secrets. Add a startup
configuration check to fail safely when required secrets are absent.

Separate deployment environments:

- Development.
- Test.
- Staging.
- Production.

Run backups and restore tests for MongoDB. Pin Node and dependency versions.

## 15. Security Considerations

Priority security work:

- Replace hardcoded JWT secrets and validate environment configuration.
- Apply authentication and authorization consistently to all routes.
- Remove user IDs supplied by clients as authority for enrollment/progress.
- Bind payment data to server-loaded course and authenticated user.
- Verify the Stripe Checkout session (paid status, metadata, amount) before finalizing an order.
- Use idempotency and replay protection for payment capture.
- Sign or authorize private media URLs.
- Validate all uploads and assignments.
- Limit request and authentication attempts.
- Enforce CORS for known origins.
- Set secure HTTP headers.
- Avoid logging sensitive values.
- Add account status and password recovery protections.
- Add audit events for admin and course state changes.
- Protect destructive course and user operations.

## 16. Important Design Decisions

1. Preserve MERN, MongoDB, Cloudinary, and Stripe.
2. Improve boundaries incrementally instead of rewriting the application.
3. Use an enrollment entity as the canonical access record.
4. Use structured modules and lessons for future learning workflows.
5. Keep authorization server-side even though route guards improve UX.
6. Use Cloudinary rather than replacing it unless private delivery or advanced
   requirements justify another provider.
7. Add Redis or BullMQ only when scale or distributed coordination requires it.
8. Add AI as a provider adapter and RAG pipeline after course resource security
   is complete.
9. Prefer deterministic workflows and rule-based progress calculations before ML.

## 17. Incremental Migration Plan

### Step 1

- Standardize environment and startup checks.
- Centralize validation and error responses.
- Protect all existing APIs with authentication and authorization.
- Fix purchase verification and canonical enrollment reads.

### Step 2

- Add canonical module, lesson, and progress entities.
- Backfill and dual-read existing curriculum data.
- Add signed media and playback resume.
- Add notifications and robust dashboards.

### Step 3

- Add assessments, reviews, moderation, and certificates.
- Add structured audit logging.
- Add background jobs for email and certificate work.

### Step 4

- Add AI summaries and instructor drafts.
- Add RAG assistant and semantic search.
- Add recommendation and analytics features after sufficient event volume.
