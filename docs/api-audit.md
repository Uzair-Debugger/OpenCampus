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
| `/instructor/course/add` | POST | Create course | Required | Instructor/Admin | Partial | Implemented, incomplete | Server-loaded owner, schema validation, draft status |
| `/instructor/course/get` | GET | List owned/all courses | Required | Instructor/Admin | Filter none | Implemented, incomplete | Pagination and ownership/admin branch |
| `/instructor/course/get/details/:id` | GET | Course detail | Required | Owner/Admin | ID only | Implemented, incomplete | Publish preview policy and validation |
| `/instructor/course/update/:id` | PUT | Update course | Required | Owner/Admin | Partial | Implemented, incomplete | Replace wholesale update, validation, state transitions |
| `/instructor/course/:id` | DELETE | Delete course | Required | Owner/Admin | ID only | Implemented, incomplete | Prefer archive; block active dependencies |
| `/media/upload` | POST | Upload a file | Required | Instructor/Admin | Multer only | Implemented, incomplete | Signed upload, MIME/size, cleanup |
| `/media/bulk-upload` | POST | Upload multiple files | Required | Instructor/Admin | Array only | Implemented, incomplete | Validate count/types and partial failures |
| `/media/delete/:id` | DELETE | Delete provider asset | Required | Instructor/Admin | ID only | Implemented, incomplete | Verify asset ownership |

## Student Catalog APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/student/course/get` | GET | List published courses | No | Public | Partial filtering/sorting | Implemented, incomplete | Add publication guarantee, pagination/search |
| `/student/course/get/details/:id` | GET | Public course detail | No | Public if published | ID only | Implemented, incomplete | Owner preview and published visibility |
| `/student/course/purchase-info/:id/:studentId` | GET | Check enrollment | Required | Self/Admin | None | Implemented, incomplete | Remove studentId; use JWT identity |

## Purchase APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/student/order/create` | POST | Create PayPal order | Required | Student | Partial course ID | Implemented, incomplete | Verify published/price/free/enrollment; capture pending order |
| `/student/order/capture` | POST | Capture and enroll | Required | Order owner/Admin | Minimal | Implemented, incomplete | Verify PayPal, idempotency, canonical enrollment |

## Student APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/student/courses-bought/get/:studentId` | GET | List purchased courses | Required | Self/Admin | Student ID | Implemented, incomplete | Canonical Enrollment data |
| `/student/course-progress/get/:userId/:courseId` | GET | Read progress | Required | Self/Admin; enrollment | IDs | Implemented, incomplete | Remove userId, add lesson progress |
| `/student/course-progress/mark-lecture-viewed` | POST | Mark lesson viewed | Required | Self enrolled | Partial | Implemented, incomplete | Resume position, completion rules |
| `/student/course-progress/reset-progress` | POST | Reset progress | Required | Self enrolled | Partial | Implemented, incomplete | Confirm semantics and audit |

## Admin APIs

| Endpoint | Method | Purpose | Auth | Authorization | Validation | Status | Improvements |
|---|---|---|---|---|---|---|---|
| `/api/admin/dashboard` | GET | Platform aggregates | Required | Admin | None | Implemented, partial | Add time ranges and audit-safe aggregates |
| `/api/admin/users` | GET | Search/paginate users | Required | Admin | Partial | Implemented, partial | Limits, sort, role/filter |
| `/api/admin/users/:id` | PATCH | Change role/status | Required | Admin | Partial allowlist | Implemented, partial | Prevent last-admin disable, audit |
| `/api/admin/courses/:id/publish` | PATCH | Set publish boolean | Required | Admin | Minimal | Implemented, partial | Replace with status transition |

## Learning APIs

The `/api` route family includes reviews, assignments, quizzes,
notifications, and analytics. These routes exist but require full workflow and
frontend verification.

| Endpoint family | Purpose | Status | Required improvement |
|---|---|---|---|
| `/api/courses/:courseId/reviews` | Create/list course reviews | Implemented, partial | Enrollment verification, moderation, aggregate |
| `/api/courses/:courseId/assignments` | Create/list assignments | Implemented, partial | Deadline, owner/UI, submissions |
| `/api/assignments/:id/submissions` | Submit | Implemented, partial | Enrollment, file validation, attempt history |
| `/api/assignments/:id/submissions/:studentId/grade` | Grade | Implemented, partial | Owner, score bounds, notification |
| `/api/courses/:courseId/quizzes` | Create/list | Implemented, partial | Student answer filtering, UI, question types |
| `/api/quizzes/:id/attempt` | Submit attempt | Implemented, partial | Enrollment, attempt limits, server time limit |
| `/api/notifications` | List/read notifications | Implemented, partial | Event producers and frontend |
| `/api/analytics/student` | Student summary | Implemented, partial | Canonical progress/enrollment |
| `/api/analytics/instructor` | Instructor summary | Implemented, partial | Course owner and order confirmation |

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
