# Database Design

## Existing MongoDB Schema

## Phase 1 Implemented Entities

- `Enrollment` provides a unique canonical user/course access record.
- `LessonProgress` provides enrollment-scoped lesson position and completion.
- `Course` now includes module/lesson compatibility structures and course status,
  while retaining legacy `curriculum` and `isPublised` fields for migration.
- `scripts/backfill-enrollments.js` backfills from confirmed Orders and legacy
  StudentCourses records.

## Phase 2 Assessment Entities

- `Assignment` stores instructions, deadline, score ceiling, late policy, and
  resubmission limits. Its historical embedded `submissions` array remains only
  for migration compatibility.
- `Submission` is the canonical per-attempt record, uniquely indexed by
  `(assignmentId, studentId, attemptNumber)`. It stores text, optional private
  file reference, late/submitted/graded status, score, feedback, and timestamps.
- `Quiz` stores multiple-choice/true-false questions, server-owned correct
  answers, point values, timing, attempt limits, pass threshold, and result
  release policy. Its old embedded `attempts` field remains only for migration.
- `QuizAttempt` stores each student's attempt number, answers, server-derived
  score, start/expiry/submission times, and state. A unique compound index
  prevents duplicate attempt numbers.
- `AssignmentFile` stores private Cloudinary authenticated raw-file metadata
  and ownership references. Download URLs are issued for five minutes after
  course-owner or enrollment checks.

The assessment history migration is additive and idempotent:
`cd server && npm run backfill:assessment-history`. It copies legacy embedded
submissions/attempts without deleting the old arrays. Run against a verified
backup before relying on canonical attempt history. Provider delivery and a
real database migration still require runtime verification.

The repository uses Mongoose collections for:

- `User`
- `Course`
- `Progress`
- `Order`
- `StudentCourses`
- `Assignment`
- `Quiz`
- `Review`
- `Notification`

The exact models should be read from `server/models`.

## Existing Relationships

```mermaid
erDiagram
    USER ||--o{ COURSE : instructor_creates
    USER ||--o{ ORDER : student_places
    USER ||--o{ STUDENT_COURSES : owns
    USER ||--o{ PROGRESS : tracks
    COURSE ||--o{ STUDENT_COURSES : appears_in
    COURSE ||--o{ ORDER : is_purchased
    COURSE ||--o{ PROGRESS : is_tracked
    COURSE ||--o{ ASSIGNMENT : contains
    COURSE ||--o{ QUIZ : contains
    COURSE ||--o{ REVIEW : receives
    USER ||--o{ REVIEW : writes
    USER ||--o{ NOTIFICATION : receives
```

## Existing Integrity Problems

1. IDs are String fields in several models.
2. `Course.students`, `StudentCourses`, and `Order` duplicate enrollment truth.
3. `CourseProgress` records user/course IDs without a canonical enrollment.
4. The curriculum is embedded, making module/lesson queries and resource
   relationships difficult.
5. Legacy assignment submissions and quiz attempts remain embedded for
   compatibility; new workflows use dedicated indexed history collections.
6. Several schemas have no required fields or indexes.
7. `isPublised` is a misspelled boolean, making status migration/error prone.
8. Review uniqueness is currently available in the new model but should be
   migrated consistently.

## Phase 3 Administration/Community/Notification Entities

- `AuditEvent` records admin/instructor moderation actions (actor, action, target type/id, reason, metadata, timestamp).
- `Category` stores admin-managed catalog categories (`name`, unique `slug`, active flag, audit actor IDs).
- `Review` now includes moderation state (`visible|reported|hidden|rejected`), report metadata, and moderator metadata; unique `(courseId, studentId)` remains enforced.
- `CourseDiscussionThread` stores async course Q&A threads (course, author, title/body, status, report/moderation fields, lastActivityAt).
- `CourseDiscussionMessage` stores thread replies (thread/course/author/body/status/report/moderation fields).
- `Course.moderation` stores submission/review actor, reason, action, and timestamps for course workflow transitions.
- `Notification` stores user, title/message/type/readAt/link/sourceType/sourceId/metadata and is indexed by user+createdAt and unread state.

## Proposed Canonical Entities

| Entity | Purpose | Key fields |
|---|---|---|
| User | Account, profile, role, status | `email`, `passwordHash`, `role`, `isActive` |
| Course | Published learning product | owner, status, category, pricing, image |
| Module | Ordered course section | course, title, order |
| Lesson | Ordered learning unit | module, title, type, video/resource, preview |
| Enrollment | Canonical course access | user, course, status, source, purchase date |
| LessonProgress | User progress for lesson | enrollment, lesson, position, viewed/completed |
| Assignment | Course work | course, title, instructions, due, max score |
| Submission | Student assignment attempt | assignment, student, content/file, attempt |
| Quiz | Assessment definition | course, title, questions, settings |
| QuizAttempt | Student attempt result | quiz, student, answers, score, timestamps |
| Review | Student course rating | course, student, rating, comment |
| Notification | User in-app event | user, type, message, readAt |
| Certificate | Completion credential | user, course, enrollment, unique verification ID, issue date, title snapshot, evidence, template version, status |
| AuditEvent | Security/admin history | actor, action, target, metadata |
| Category | Managed course taxonomy | name, slug, status |

## Proposed ER Diagram

```mermaid
erDiagram
    USER ||--o{ COURSE : owns
    USER ||--o{ ENROLLMENT : has
    COURSE ||--o{ ENROLLMENT : admits
    COURSE ||--o{ MODULE : contains
    MODULE ||--o{ LESSON : contains
    ENROLLMENT ||--o{ LESSON_PROGRESS : tracks
    LESSON ||--o{ LESSON_PROGRESS : has
    COURSE ||--o{ ASSIGNMENT : includes
    USER ||--o{ SUBMISSION : submits
    ASSIGNMENT ||--o{ SUBMISSION : receives
    ASSIGNMENT ||--o{ ASSIGNMENT_FILE : stores
    COURSE ||--o{ QUIZ : includes
    USER ||--o{ QUIZ_ATTEMPT : attempts
    QUIZ ||--o{ QUIZ_ATTEMPT : receives
    COURSE ||--o{ REVIEW : receives
    USER ||--o{ REVIEW : writes
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ CERTIFICATE : earns
    COURSE ||--o{ CERTIFICATE : certifies
    USER ||--o{ AUDIT_EVENT : performs
```

## Constraints and Unique Indexes

- `users.userEmail`: unique, normalized.
- `enrollments`: unique `(userId, courseId)`.
- `lessonProgress`: unique `(enrollmentId, lessonId)`.
- `submissions`: unique attempt key `(assignmentId, studentId, attemptNumber)`.
- `quizAttempts`: unique attempt key `(quizId, studentId, attemptNumber)`.
- `assignmentFiles.publicId`: unique provider asset identity.
- `assignmentFiles`: indexes on assignment, course, and uploader to scope reads.
- `reviews`: unique `(courseId, studentId)`.
- `certificates`: unique `verificationId`, `enrollmentId`, and `(userId, courseId)`; one
  credential per canonical enrollment. `enrollmentId`, `courseTitleSnapshot`,
  `issueDate`, `evidence`, and `templateVersion` are immutable after issue.
  Only `status` (`valid`/`revoked`) may be changed by server code.
- `categories.slug`: unique.
- `notifications`: index `(userId, createdAt)`.

The current completion policy treats every course lesson, assignment, and quiz
as required because these models do not expose an optional-requirement flag.
Lessons require completed `LessonProgress`; assignments require a canonical
submission; quizzes require a submitted, scored attempt meeting `passPercent`
(or any scored submission when the threshold is zero). The certificate's
completion evidence date is the latest required completion event.

## Migration Considerations

1. Add new fields and collections first.
2. Convert string IDs through a backup and batch script.
3. Backfill enrollments from confirmed orders.
4. Backfill lesson progress from existing lecture progress.
5. Add dual reads until consumers are migrated.
6. Make writes transactional or compensating for purchase/enrollment updates.
7. Verify counts and access with a reconciliation report.
8. Remove legacy fields only after rollback is no longer required.

### Phase 2 Migration Notes

1. Deploy the new `Submission`, `QuizAttempt`, and `AssignmentFile` collections
   and their indexes before using assessment APIs.
2. Back up MongoDB and run the assessment history backfill. It does not delete
   embedded legacy arrays and can be safely re-run.
3. Reconcile migrated attempt counts and grades against embedded arrays.
4. Existing `fileUrl` values are preserved as `legacyFileUrl`; they may remain
   public provider URLs and are not converted to private Cloudinary assets.
5. Do not remove legacy fields until backfill and access checks are complete.

## Phase 5 AI Entities

- `AiUsage` records feature-level provider calls with user/course scope, status,
  prompt/completion/total tokens, estimated cost, latency, provider/model,
  idempotency key, request metadata, and error code. Indexes support user and
  course daily-limit queries.
- `AiDraft` records instructor-facing AI drafts (`summary`, `quiz`, `outline`,
  `assignment`, `rubric`, `flashcards`) with `draft|approved|rejected` status,
  source IDs/refs, creator/reviewer, provider/model, prompt version, input
  checksum, and idempotency key. Approval metadata is stored on the draft; AI
  output never writes directly into published Course content.
- `AiResource` records the indexed course source (course, optional lesson,
  createdBy, title, source type/ref, MIME/original name, checksum, text, status,
  publish-visibility flag, metadata, and errors).
- `AiResourceChunk` records chunk text, hash, offsets, course/lesson/source IDs,
  optional embedding/model, active flag, and source title/type. It has a unique
  `(resourceId, chunkIndex)` index and course/active indexes for scoped
  retrieval.
- `AiChatMessage` records minimal course/user-scoped chat turns with role,
  content, mode, source IDs, citations, status, and provider/model. Users can
  delete their own course history and report assistant messages.

### AI Indexes and Integrity Rules

- Retrieval requires course ID match, active chunk, and an active indexed
  resource whose `isPublishedVisible` flag is true.
- Course publish/unpublish calls `syncCourseResourceVisibility` to deactivate
  chunks for unpublished courses and reactivate only chunks belonging to
  indexed resources when published.
- Re-ingesting a lesson/source deactivates older resources/chunks so stale
  content is not retrieved.
- All generation endpoints accept an optional idempotency key; repeated
  requests return the existing draft when available.
