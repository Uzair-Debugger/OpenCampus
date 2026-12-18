# Repository Audit: Missing, Broken, and Incomplete Features

## Scope and Confidence

This is a static audit of the repository plus targeted build and syntax checks.
Items marked **Verified** were traced through code. **Runtime Verification
Required** means the source exists but behavior depends on MongoDB, provider
sandbox credentials, or browser execution.

> **Note:** This is a historical audit snapshot. Several findings below (notably
> payment identity, free enrollment, course publishing/moderation, and
> notifications) have since been implemented. See `implementation-status.md` for
> the current state. PayPal references below describe the superseded flow;
> payments now use Stripe Checkout.

## Severity Definitions

- **Critical**: Blocks core security or business correctness.
- **High**: Major workflow is incomplete or unreliable.
- **Medium**: Important feature or maintainability problem.
- **Low**: UX or quality improvement.

## Verified Findings

| ID | Feature/component | Current implementation | Problem | Expected behavior | Affected files/modules | Severity | Recommended solution | Dependencies |
|---|---|---|---|---|---|---|---|---|
| AUD-001 | JWT configuration | Server middleware and login now use `JWT_SECRET` environment variable, with a development fallback | Shared fallback secret remains unsafe for production and startup does not reject missing configuration | Production startup requires a strong secret and rejects unsafe defaults | `server/middleware/auth-middleware.js`, `server/controllers/auth-controller/index.js` | Critical | Add startup environment validation and remove fallback outside development | Deployment configuration |
| AUD-002 | Registration | Name, email, password, and role validation exist partially | Email format and normalized uniqueness need stronger validation; reset/status flows are absent | Validated account creation and normalized email uniqueness | `server/controllers/auth-controller/index.js`, `server/models/User.js` | High | Add Zod/Joi or a shared validator, email format, password policy, and is-active enforcement | LMS-01, LMS-13 |
| AUD-003 | Login abuse protection | bcrypt and JWT login exist | No rate limit, lockout, MFA, refresh-token rotation, or reset flow | Block brute force and recover accounts securely | Auth routes/controller/middleware | Critical | Add rate limits, reset-token entity, short-lived access and refresh tokens | LMS-13, Redis optional |
| AUD-004 | Route authorization | Role middleware exists and some routes use it | Several legacy student and media/progress routes need complete identity/ownership checks; public routes expose course details | Every protected route checks auth, role, ownership, and enrollment | `server/routes/*`, `server/controllers/*`, `server/middleware/auth-middleware.js` | Critical | Centralize auth/authorize middleware and add resource-specific guards | LMS-02 |
| AUD-005 | Payment identity | Order creation now loads course server-side and uses authenticated identity | Capture still needs replay/idempotency checks and provider payment verification against the original PayPal payment | Capture only once, after verifying PayPal and ownership | `server/controllers/student-controller/order-controller.js` | Critical | Add idempotent capture, provider status verification, pending order state, and audit record | LMS-05 |
| AUD-006 | Duplicate enrollment sources | `StudentCourses`, `Course.students`, `Order`, and `CourseProgress` coexist | Different collections can drift and represent different forms of truth | One canonical `Enrollment` model derives access and reporting | `server/models/StudentCourses.js`, `server/models/Course.js`, `server/models/Order.js` | High | Introduce Enrollment and migrate reads/writes | LMS-05 |
| AUD-007 | Free enrollment | Only PayPal purchase flow exists | Free courses cannot be enrolled without payment | Free course uses an enrollment service; paid course uses payment service | Order and course routes/controllers | High | Add price rule and enrollment endpoint | LMS-05 |
| AUD-008 | Course publishing | `isPublised` boolean exists; catalog can filter it | Typo, ambiguous drafts, no approval or archive state | Course status workflow: draft, review, published, archived | `server/models/Course.js`, instructor/admin routes | High | Rename/migrate status field and add review transitions | LMS-04 |
| AUD-009 | Course ownership | Instructor course list/detail/update contains ownership checks | Course creation accepts only instructor/admin route but data ownership is now normalized; delete also exists partially | Owner/admin only may edit/delete; published catalog remains public | Course routes/controllers | High | Add service-level ownership helper and tests | LMS-02, LMS-04 |
| AUD-010 | Instructor data deletion | Delete route exists in course routes | No handling for dependent orders, progress, submissions, or media; destructive deletion may leave orphaned data | Archive courses and block destructive delete while active records exist | `server/routes/instructor-routes/course-routes.js` | High | Implement archive and dependent-record policy | LMS-04 |
| AUD-011 | Curriculum structure | Curriculum is an embedded flat lecture array | Modules, lesson types, prerequisites, captions, resources, and lesson-level IDs are missing or weak | Module/lesson entities with order and content types | `server/models/Course.js`, add/edit course UI | High | Incrementally add Module/Lesson entities and migrate curriculum | LMS-04, LMS-06 |
| AUD-012 | Video upload | Multer uploads files to disk; Cloudinary accepts `resource_type: auto` | Temp cleanup is absent, file validation is weak, public URL access is not enrollment-bound | Signed uploads, validated media metadata, private delivery for paid lessons | `server/routes/instructor-routes/media-routes.js`, `server/helpers/cloudinary.js` | Critical | Add signed/direct upload, MIME/size checks, cleanup, and playback authorization | LMS-06 |
| AUD-013 | Video playback | React Player plus custom controls exists | `onProgressUpdate` can trigger repeatedly, no playback position persistence, no secure URL, and video error states are incomplete | Resumable lesson position and durable completion | `client/src/components/video-player/index.jsx`, progress pages/controller | High | Persist position, normalize completion, handle playback errors | LMS-06, LMS-07 |
| AUD-014 | Student course progress | Progress arrays mark lectures viewed and completion is calculated | Completion can duplicate progress; progress lookup depends on user-supplied IDs; no lesson-type or resume support | Enrollment-bound, unique lesson progress with resume and completion state | `server/models/CourseProgress.js`, progress controller/routes | Critical | Create canonical LessonProgress and enforce enrollment | LMS-07 |
| AUD-015 | Course navigation | Sidebar lesson list does not reliably switch lectures | Current list is not wired to a lesson selection action in the progress page | Students can select completed/current/next lessons | `client/src/pages/student/course-progress/index.jsx` | High | Add active-lecture selection and next/previous controls | LMS-07 |
| AUD-016 | Free previews | Course details can show preview videos | Preview is URL-controlled and not access-aware in backend | Preview only for explicitly marked lessons | Course details and media routes | High | Server-side preview flag and delivery policy | LMS-04, LMS-06 |
| AUD-017 | Student dashboard | Student course list and home page exist | No continue-learning, deadline, grade, completion, or learning-history overview | Role-specific dashboard with progress and upcoming work | Student pages/context | Medium | Add dashboard summary queries | LMS-07, LMS-12 |
| AUD-018 | Instructor dashboard | Basic counts and revenue are calculated in React | Revenue is estimated from course list and student array rather than confirmed orders; no progress/submission data | Metrics derive from Enrollment, Order, Progress, and Assessment records | `client/src/components/instructor-view/dashboard/index.jsx` | High | Move aggregation to backend analytics endpoint | LMS-12 |
| AUD-019 | Course list | Filters and sorting exist for category, level, language, and price | No server pagination, text search, URL query normalization, or published-only guarantees for every path | Paginated, searchable published catalog | `server/controllers/student-controller/course-controller.js`, student catalog page | High | Add pagination/search indexes and stable query contracts | LMS-04 |
| AUD-020 | Catalog course details | Course details loads by ID | No server check for publication before public display | Public only returns published courses; owner/admin can preview draft | Student course controller/routes | High | Add visibility middleware and publication rules | LMS-04 |
| AUD-021 | Registration role selection | Frontend now allows student/instructor role selection | Initial no-role public registration was previous behavior; admin creation should remain privileged | Students/instructors choose allowed role; admin cannot self-register | Auth page/controller | High | Keep role allowlist and privileged admin creation | LMS-01, LMS-02 |
| AUD-022 | Account status | `isActive` exists for backend login and admin role updates | UI and middleware do not consistently prevent active-session use after deactivation | Deactivation revokes sensitive access quickly | User model/admin routes | High | Add session/token revocation or account check middleware | LMS-13 |
| AUD-023 | Password recovery | No reset flow is implemented | No forgot-password or reset-token lifecycle | Short-lived, single-use reset with email provider | Auth routes/model | Critical | Add reset token model/service and email integration | LMS-13 |
| AUD-024 | Assignments | Assignment model/routes exist partially | No complete instructor UI, file validation, resubmission history, or deadline enforcement | Full assignment lifecycle | `server/models/Assignment.js`, learning routes | High | Complete backend workflows and add frontend | LMS-08 |
| AUD-025 | Quiz creation and attempts | Quiz model and attempt route exist partially | No complete instructor/student UI, server time enforcement, question types, attempt limits, or result review policy | Full quiz lifecycle with server-side grading | `server/models/Quiz.js`, learning routes | High | Complete entity invariants and UI; protect answers from student API responses | LMS-09 |
| AUD-026 | Reviews | Review model/upsert route exists | No moderation UI, report workflow, or complete aggregate on course card | Enrolled unique review and moderation path | `server/models/Review.js`, learning routes | Medium | Add moderation/report and aggregate response | LMS-10 |
| AUD-027 | Notifications | Notification model and backend routes exist | No frontend bell/list or enrollment/deadline event producers | In-app notification center and critical event emails | `server/models/Notification.js`, learning routes | High | Build UI and event producers | LMS-11 |
| AUD-028 | Certificates | No certificate implementation | No completion certificate or public verification | Issue certificate only after required course work | CourseProgress plus missing certificate model | Medium | Add certificate entity and verification page | LMS-14 |
| AUD-029 | Analytics | Partial admin, instructor, and student endpoints exist | No event warehouse, time series, completion funnels, or cached rollups | Accurate role dashboards and platform trends | Learning/admin routes | Medium | Add analytics queries and event model later | LMS-12 |
| AUD-030 | Admin course moderation | Admin route can toggle publish, but no moderation workflow | No status reasons, review queue, audit event, or category management | Admin review queue and audit trail | `server/routes/admin-routes.js` | High | Add course statuses and AuditEvent | LMS-03, LMS-04 |
| AUD-031 | Admin UI | Admin page and user management exist partially | No pagination result controls, course moderation, audit log, or settings UI | Complete admin console | `client/src/pages/admin/index.jsx`, admin APIs | High | Extend existing page and backend pagination | LMS-03 |
| AUD-032 | API consistency | Existing APIs return success/data but vary in validation and errors | Legacy routes have inconsistent nulls, console logging, and generic 500 responses | Stable response/error conventions | All Express routes/controllers | High | Centralize error middleware and validators | LMS-02 |
| AUD-033 | Logging | Console logs are widespread | No correlation IDs, structured logs, or provider-operation metrics | Structured request and audit logging | `server/server.js`, middleware/controllers | High | Add pino/winston only if justified, request IDs, sanitized errors | LMS-13 |
| AUD-034 | CORS/config | CORS uses `CLIENT_URL`; startup requires MongoURI | Missing startup validation for JWT and provider secrets | Fail fast for invalid production configuration | `server/server.js`, `.env.example` | High | Add environment schema and startup validation | LMS-13 |
| AUD-035 | Server startup | Server calls `app.listen` directly | Test processes cannot easily import/close server; no graceful shutdown | Export app, separate listen, graceful database/provider shutdown | `server/server.js` | Medium | Refactor server bootstrap | LMS-16 |
| AUD-036 | Tests | Server has three Node middleware tests; frontend has no test suite | No integration/E2E tests or fixture database | Automated unit, API, frontend, and critical E2E coverage | `server/test`, client package | High | Add test dependencies only when implementation phases require them | LMS-16 |
| AUD-037 | Frontend lint | Build passes; lint has 28 warnings after configuration changes | Missing keys, hook dependencies, unused variables remain; PropTypes baseline is disabled | Clean lint or enforced focused rules | `client/src/**/*` | Medium | Fix substantive warnings, keep PropTypes rule appropriate for JS | LMS-16 |
| AUD-038 | Student course details bug | Some legacy state cleanup referenced removed `setCoursePurchaseId` | Static code has been partially corrected, but remaining runtime behavior needs browser verification | Clean navigation and state reset | `client/src/pages/student/course-details/index.jsx` | Medium | Browser smoke test and remove stale state | LMS-04 |
| AUD-039 | Instructor course list | Delete button now calls backend delete; table lacks keys in some maps | Destructive UX and React key behavior need full browser verification | Confirmed archive/delete with stable UI | `client/src/components/instructor-view/courses/index.jsx` | Medium | Add confirmations, toasts, refresh state | LMS-04 |
| AUD-040 | Course data validation | Mongoose Course fields remain mostly strings/numbers | No schema required fields, enum, limits, or indexes | Consistent validated course entities | `server/models/Course.js` | High | Add schema validation and indexes | LMS-04 |
| AUD-041 | Mongoose ObjectIds | Several IDs remain strings in User/Course/Progress/Order models | String equality and $addToSet can permit mismatches and inefficient joins | Typed ObjectId references and unique compound indexes | Models and controllers | High | Migration plan for ObjectId relationships | LMS-05 |
| AUD-042 | AI features | AI architecture is documented only | No provider adapter, RAG ingestion, embeddings, or chat | AI only after enrollment, resource, and security foundations | No implementation files | Medium | Implement incremental P1 AI features | LMS-15 |
| AUD-043 | Real-time/community | No discussion or direct message implementation | No threads, moderation, or delivery mechanism | Async Q&A/discussion before optional realtime | Not present | Low | Use MongoDB threads and notifications | LMS-10 |
| AUD-044 | Live learning | No WebRTC implementation | Synchronous live learning is absent | Optional live classes after core LMS | Not present | Low | Defer until product demand | LMS-17 |

## Runtime Verification Required

These areas cannot be fully confirmed by static source review:

1. MongoDB connection with the local or Atlas database.
2. PayPal sandbox create/capture behavior.
3. Cloudinary upload/delete behavior and credential names.
4. Browser auth redirects for student, instructor, and admin.
5. Course progress repeated video completion behavior.
6. Browser payment redirect/cancel/capture state.
7. Responsive layouts and keyboard accessibility.
8. Existing database records migrating after ObjectId and status changes.
9. Backend process behavior if MongoDB is unavailable.
10. Whether external provider credentials are present locally.
