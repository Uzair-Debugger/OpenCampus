# 🎓 OpenCampus

**OpenCampus** is a full-stack Learning Management System built with the MERN stack. Instructors create and moderate courses, students enroll (free or paid), learn with progress tracking, and admins manage the platform. Payments are processed with **Stripe Checkout** — the previous PayPal integration has been replaced.

Phases 0–4 are complete. Phase 4 added canonical role-based analytics and completion certificates. AI-assisted learning remains a later phase and was intentionally not implemented here.

---

## ✅ Current Status

| Phase | Scope | Status |
|---|---|---|
| Phase 0 | Foundation, auth, RBAC, validation, environment config | Complete |
| Phase 1 | Catalog, free enrollment, canonical enrollment, progress | Complete |
| Phase 2 | Module/lesson authoring, assignments, quizzes, grading | Complete |
| Phase 3 | Admin dashboard, course moderation, reviews, community, notifications | **Complete** |
| Phase 4 | Canonical analytics, completion certificates, public verification | **Complete** |

> Automated checks: `cd server && npm test` and `cd client && npm run build` both pass. Live Stripe, MongoDB, Cloudinary, and browser verification is recommended before production deployment.

---

## 🚀 Features

### Instructor
- Course creation and editing with **Free/Paid pricing toggle** (free courses are normalized to `pricing = 0`, `isFree = true`).
- Ordered modules with video and text lessons, free previews, and rich course details.
- Structured curriculum authoring with validation and server-side ownership checks.
- Submit courses for admin review; direct instructor publishing is blocked.
- Media upload (images/videos) to Cloudinary.
- Assignment and quiz authoring, deadlines, grading, feedback, and instructor inbox.
- Course discussions with students and notification events on new activity.
- Canonical analytics for owned courses: unique enrollments, confirmed revenue, completion, engagement, grade distribution, and submission backlog.

### Student
- Browse, search, filter, and sort published courses.
- **Paid enrollment** through Stripe Checkout or **free enrollment** with no payment step.
- Video streaming with lesson progress, completion, and resume support.
- Course details with free previews, ratings, reviews, and report action.
- Async course Q&A discussions (no WebSockets or live chat).
- Assignments, quizzes, graded results, and a notification center (list, unread count, mark read).
- Private learning analytics: enrolled/in-progress/completed counts, recent activity, continue-learning, assessment and deadline overview.
- Completion certificates issued once per enrollment with a private printable view and minimal public verification page.

### Admin & Moderation
- Server-aggregated dashboard: users, courses, orders, revenue, pending moderation, reported reviews.
- Paginated user search/filter/sort with safe role/status changes, self-protection, and last-admin protection.
- Instructor verification and account status notifications.
- Course moderation state machine: `draft → in_review → changes_requested / published / archived`, with actor, reason, and audit records.
- Category CRUD/disable with unique slugs.
- Enrollment management using the canonical `Enrollment` model.
- Review and discussion moderation with hidden/rejected/report states.
- Audit log of role, status, verification, category, enrollment, course, and review actions.
- Canonical platform analytics with bounded UTC date ranges, role/status counts, revenue/completion summaries, and consistent daily trends.

### Notifications
- Complete notification model: user, title, message, type, read state, link, source, timestamp.
- Owner-scoped list, unread count, mark-read, and mark-all-read APIs with a header UI.
- Events for enrollment, assignment created/due soon, submission graded, course publish/moderation, and account/enrollment status.
- In-app first; email via an opt-out-aware adapter. `EMAIL_PROVIDER=console` is supported for local development; provider failures are logged and never break the underlying LMS action.

---

## 💳 Payments (Stripe)

- **Stripe Checkout** (`mode: "payment"`) replaces PayPal. Price is always derived server-side from the course record — client-supplied price/user/owner values are ignored.
- `POST /student/order/create` creates a pending `Order` and a Checkout Session, returning `checkoutUrl` / `approveUrl`.
- `POST /student/order/capture` retrieves the session from Stripe and verifies: `payment_status === "paid"`, metadata `orderId`, session/order match, and amount before finalizing enrollment.
- `POST /api/payments/stripe/webhook` verifies the `Stripe-Signature` header with `STRIPE_WEBHOOK_SECRET` and finalizes orders idempotently (source of truth in production).
- Finalization marks the order paid/confirmed, upserts one canonical `Enrollment`, and preserves legacy purchase records for migration compatibility.
- Free courses never create a Stripe session; they use `POST /student/course/enroll/:id`.
- Legacy PayPal fields remain on `Order` only for historical record compatibility — PayPal is no longer part of the active checkout flow.

---

## 🏗️ Tech Stack

- **Frontend**: React 18 + Vite + Tailwind CSS, Radix UI, React Router v6, React Context, Axios with JWT interceptor, Framer Motion, React Confetti, React Player.
- **Backend**: Node.js + Express.js, Mongoose/MongoDB, JWT auth, bcryptjs, Multer, Cloudinary.
- **Payments**: Stripe Checkout + signed webhooks (`stripe` Node SDK).
- **Testing**: Node's built-in test runner (`npm test`) and Vite production build.

---

## 📂 Project Structure

```text
OpenCampus/
├── client/                          # React + Vite frontend
│   └── src/
│       ├── pages/
│       │   ├── auth/                 # Login / register
│       │   ├── instructor/           # Instructor dashboard & course editor
│       │   ├── student/              # Catalog, details, progress, payment return
│       │   ├── course-assessments/   # Assignments & quizzes
│       │   ├── admin/                # Admin dashboard & moderation UI
│       │   └── not-found/
│       ├── components/
│       │   ├── instructor-view/      # Course landing, curriculum, media
│       │   ├── student-view/         # Header notification center, course cards
│       │   ├── common-form/          # Shared form controls
│       │   ├── video-player/         # Custom React Player controls
│       │   └── ui/                   # Reusable Radix/Tailwind components
│       ├── context/                  # Auth, instructor, student state
│       ├── services/                 # API service functions
│       ├── config/                   # Form configs and constants
│       └── api/axiosInstance.js      # Axios + JWT interceptor
│
└── server/                          # Node + Express backend
    ├── server.js                    # Entry point (raw Stripe webhook route)
    ├── routes/                      # auth, instructor, student, admin, media, learning
    ├── controllers/
    │   ├── auth-controller/
    │   ├── instructor-controller/
    │   ├── student-controller/      # Orders, Stripe webhook, progress, enrollment
    │   └── admin-controller/
    ├── models/                      # User, Course, Order, Enrollment, LessonProgress,
    │                                # Assignment, Submission, Quiz, QuizAttempt, Review,
    │                                # CourseDiscussionThread, CourseDiscussionMessage,
    │                                # Notification, AuditEvent, Category, ...
    ├── services/                    # enrollment, notification, audit, deadline,
    │                                # course-visibility, course-content, assessment
    ├── helpers/                     # stripe.js, cloudinary.js
    ├── middleware/                  # auth-middleware, http-middleware
    ├── config/environment.js
    └── test/                        # Node test suite
```

Documentation lives in `docs/` (roadmap, architecture, database design, API/security audits, decisions, testing strategy, and implementation status).

---

## ⚡ API Overview

### Auth
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/check-auth`

### Instructor
- `POST /instructor/course/add`, `GET /instructor/course/get`, `GET /instructor/course/get/details/:id`, `PUT /instructor/course/update/:id`
- `POST /instructor/course/:id/submit-for-review` — submit for admin moderation
- `POST /media/upload-lecture`, `POST /media/bulk-upload`, `DELETE /media/delete/:id`

### Student courses, enrollment & payments
- `GET /student/course/get`, `GET /student/course/get/details/:id`
- `POST /student/course/enroll/:id` — free enrollment (no payment)
- `POST /student/order/create` — create Stripe Checkout session
- `POST /student/order/capture` — verify Stripe session and finalize order
- `POST /api/payments/stripe/webhook` — signed Stripe webhook
- `GET /student/courses-bought/get`
- `GET /student/course-progress/get/:courseId`, `POST /student/course-progress/mark-lecture-viewed`, `POST /student/course-progress/reset-progress`

### Learning, reviews & community
- Assignments, submissions, grading, quizzes, and attempts under `/api/assignments` and `/api/quizzes`
- `POST /student/course/:courseId/review`, `GET /student/course/:courseId/reviews`, `POST /student/course/review/:reviewId/report`
- Course discussion threads/messages with report and moderation endpoints

### Notifications
- `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all`

### Admin
- `GET /api/admin/dashboard`
- User search/filter/sort and role/status/verification actions
- Course moderation queue and approve/reject/request-changes/archive/restore
- Category CRUD/disable, enrollment management, review/discussion moderation, audit log

---

## 🛠️ Installation & Setup

### Prerequisites
- Node.js >= 18
- MongoDB (local or Atlas)
- Stripe account (test mode keys are enough for development)
- Cloudinary account

### Backend

```bash
cd OpenCampus/server
npm install
cp .env.example .env
```

Configure `server/.env`:

```env
MONGO_URI=mongodb://127.0.0.1:27017/opencampus
PORT=5000
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL=http://localhost:5173

# Stripe (required for paid courses)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
PAYMENT_PROVIDER=stripe

# Email (optional; console adapter is the default)
EMAIL_PROVIDER=console

# Media
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Start the API:

```bash
npm run dev     # http://localhost:5000
npm test        # Node test suite
```

### Frontend

```bash
cd OpenCampus/client
npm install
npm run dev     # http://localhost:5173
```

Set `VITE_API_URL` in `client/.env` if the API is not at `http://localhost:5000`.

---

## 💳 Stripe webhook setup

1. In the Stripe Dashboard, add an endpoint pointing to `http://your-domain/api/payments/stripe/webhook`.
2. Subscribe to `checkout.session.completed`.
3. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. For local development, use the Stripe CLI:
   ```bash
   stripe listen --forward-to localhost:5000/api/payments/stripe/webhook
   ```
5. Test a paid course in Stripe test mode and confirm only one `Enrollment` is created.
6. Test a free course and confirm no Stripe session is created.

---

## 🧪 Verification

- `cd server && npm test` — automated backend tests (models, services, auth, API smoke, course progress, Phase 3 behavior).
- `cd client && npm run build` — production build.
- Manual browser checks:
  1. Register as instructor, create a **Free** course and a **Paid** course.
  2. Submit each for review; as admin, approve them through the moderation queue.
  3. As student, enroll in the free course and complete Stripe Checkout for the paid course.
  4. Confirm both appear in **My Courses** and lesson video plays.
  5. Post a review and a discussion question; report and moderate them as admin.
  6. Check the notification bell for enrollment/moderation events and mark all read.
  7. Log in as a second student and verify they cannot access the first student's progress, reviews, or notifications.

---

## 🔮 Roadmap

### Next: AI & advanced learning (Phase 5)
- Provider-backed AI lesson summaries and study notes.
- RAG course assistant grounded in enrolled course content.
- AI-generated quizzes and flashcards.
- Semantic course search and recommendations.

### Also planned
- Instructor payout workflows.
- Coupons and discounts.
- Password reset, rate limiting, and account lockout.
- MongoDB-backed integration/E2E tests and protected/signed media delivery.

Live classrooms/WebRTC are deferred; community is intentionally async only.

---

## 📚 Documentation

- `docs/feature-roadmap.md` — phased feature plan
- `docs/implementation-status.md` — current feature matrix
- `docs/implementation-guide.md`, `docs/architecture.md`, `docs/decisions.md`
- `docs/database-design.md` — schemas and indexes
- `docs/api-audit.md`, `docs/security-audit.md`, `docs/testing-strategy.md`
- `docs/ai-integration.md` — planned AI architecture

---

## 📝 License

This project is licensed under the ISC License.

---

## 🙋 Support

For issues or questions, open an issue in the **OpenCampus** repository.

---

**OpenCampus — a modern, moderated, payment-ready LMS built for learning at scale.**
