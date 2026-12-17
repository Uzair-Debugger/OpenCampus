# Database Design

## Existing MongoDB Schema

## Phase 1 Implemented Entities

- `Enrollment` provides a unique canonical user/course access record.
- `LessonProgress` provides enrollment-scoped lesson position and completion.
- `Course` now includes module/lesson compatibility structures and course status,
  while retaining legacy `curriculum` and `isPublised` fields for migration.
- `scripts/backfill-enrollments.js` backfills from confirmed Orders and legacy
  StudentCourses records.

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
5. Assignment submissions and quiz attempts are embedded arrays but lack
   submission/attempt histories where a resubmit is required.
6. Several schemas have no required fields or indexes.
7. `isPublised` is a misspelled boolean, making status migration/error prone.
8. Review uniqueness is currently available in the new model but should be
   migrated consistently.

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
| Certificate | Completion credential | user, course, ID, issue date |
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
- `reviews`: unique `(courseId, studentId)`.
- `certificates`: unique `(courseId, userId)` or unique verification ID.
- `categories.slug`: unique.
- `notifications`: index `(userId, createdAt)`.

## Migration Considerations

1. Add new fields and collections first.
2. Convert string IDs through a backup and batch script.
3. Backfill enrollments from confirmed orders.
4. Backfill lesson progress from existing lecture progress.
5. Add dual reads until consumers are migrated.
6. Make writes transactional or compensating for purchase/enrollment updates.
7. Verify counts and access with a reconciliation report.
8. Remove legacy fields only after rollback is no longer required.

No migration should run destructively in this audit phase.
