# 🎓 OpenCampus

<p align="center"><img src="client/public/campus/campus.svg" width="460" alt="OpenCampus campus illustration"></p>

OpenCampus is a MERN learning platform for self-paced courses and live teaching.
Instructors publish lessons, host classes and grade assessments. Students enroll, join
discussions, track progress and earn certificates. Admins moderate courses and reviews.

[Run a live classroom](#live-classroom) · [Pre-merge checklist](#before-merging)

---

## ✅ Current Status

| Phase | Scope | Status |
|---|---|---|
| Phase 0 | Foundation, auth, RBAC, validation, environment config | Complete |
| Phase 1 | Catalog, free enrollment, canonical enrollment, progress | Complete |
| Phase 2 | Module/lesson authoring, assignments, quizzes, grading | Complete |
| Phase 3 | Admin dashboard, course moderation, reviews, community, notifications | **Complete** |
| Phase 4 | Canonical analytics, completion certificates, public verification | **Complete** |
| Live classroom | LiveKit media, moderation, attendance and replays | Local testing |

> Automated checks: `cd server && npm test` and `cd client && npm run build` both pass. Live Stripe, MongoDB, Cloudinary, and browser verification is recommended before production deployment.

---

## 🚀 Features

### Instructor
- Schedule live classes, approve screen sharing, moderate participants and review attendance.
- Course creation and editing with **Free/Paid pricing toggle** (free courses are normalized to `pricing = 0`, `isFree = true`).
- Ordered modules with video and text lessons, free previews, and rich course details.
- Structured curriculum authoring with validation and server-side ownership checks.
- Submit courses for admin review; direct instructor publishing is blocked.
- Media upload (images/videos) to Cloudinary.
- Assignment and quiz authoring, deadlines, grading, feedback, and instructor inbox.
- Course discussions with students and notification events on new activity.
- Canonical analytics for owned courses: unique enrollments, confirmed revenue, completion, engagement, grade distribution, and submission backlog.

### Student
- Join live classes, present with approval, participate in polls and watch saved clips.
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
- Schedule live classes, approve screen sharing, moderate participants and review attendance.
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

## Live classroom

An instructor schedules a class inside a published course. Enrolled students can join with
their camera and microphone off, raise a hand, chat, vote and request permission to present.
LiveKit forwards audio, camera and screen tracks. Socket.IO handles classroom events.
MongoDB stores sessions, attendance intervals and private WebM clips through GridFS.

### Run a class on one computer

Use Node.js 22.12+, a running local MongoDB and two separate Chromium profiles.
Run commands from the repository root unless a step says otherwise. For this local test
you can leave Stripe, Cloudinary and LiveKit Cloud unconfigured.

**1. Install dependencies and prepare the environment.**

```sh
npm ci --prefix server
npm ci --prefix client
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy [server/.env.example](server/.env.example) to `server/.env` only if the file is missing.
Edit the existing entries once. Use the generated value for JWT_SECRET. The optional
DEMO_PASSWORD is a new password you choose for seeded accounts. Remove it after seeding.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/opencampus_demo
PORT=5000
JWT_SECRET=<paste-generated-value>
CLIENT_URL=http://localhost:5173
LIVEKIT_URL=ws://127.0.0.1:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
LIVEKIT_HTTP_URL=
DEMO_DB=opencampus_demo
DEMO_PASSWORD=<choose-at-least-16-characters>
```

These LiveKit credentials are public development defaults. Keep the service on loopback.
The API derives the HTTP endpoint from LIVEKIT_URL when LIVEKIT_HTTP_URL is empty.
Keep secrets out of Git and Vite. The client defaults to `VITE_API_URL=http://localhost:5000`.

**2. Prepare accounts.** For a new, empty local demo database run this once.
The seed script reads process variables, so load the file explicitly.

```sh
node --env-file=server/.env server/scripts/seed-campus.js
```

If you already have course data, keep your existing MONGO_URI, skip seeding and use the
owner of a published course and a student with active or completed enrollment in that course.

**3. Start three terminals.** Install [LiveKit Server](https://docs.livekit.io/home/self-hosting/local/)
using Homebrew on macOS (`brew install livekit`) or the matching
[release archive](https://github.com/livekit/livekit/releases) on Windows or Linux.
Extract the executable and add its directory to PATH. On Windows you can also run
`.\livekit-server.exe` from its extracted folder. The server is separate from the npm SDKs.

| Terminal | Run | Expected result |
|---|---|---|
| 1 | `livekit-server --dev --bind 127.0.0.1` | Media service listens locally on port 7880 |
| 2 | `npm start --prefix server` | MongoDB connects and Express starts on port 5000 |
| 3 | `npm run dev --prefix client -- --port 5173 --strictPort` | Open http://localhost:5173 |

### Before merging

Use a regular window for `instructor@example.com` and an incognito window for
`student1@example.com`. Both use the password you chose. Use headphones and test
one microphone at a time to avoid feedback.

- [ ] **Schedule.** In `/live`, choose Full-Stack Web Development, enter a title and local time, then select **Schedule**. Verify the student sees the class. Cancel a spare session and check it cannot be joined.
- [ ] **Join.** Select **Start class**, then **Join class** in both profiles. Refresh the student list if needed. Test input selection and join muted. Verify each participant can see and hear the other when enabled.
- [ ] **Present.** Share an instructor window and stop from the browser. Have the student raise a hand and request sharing. Approve, let the student choose a window, then revoke. The shared stage should clear.
- [ ] **Interact.** Exchange chat messages, ask a yes/no poll and change the student's vote. The total should remain one. Mute the student and have them unmute themselves.
- [ ] **Record.** With consent, record a short narrated clip. Verify the recording indicator, select **Stop and save** and wait for **Replay saved** before leaving.
- [ ] **Recover.** Leave and rejoin as the student. The class should remain live and attendance should show separate visits. Try a duplicate join from a second tab.
- [ ] **Finish.** End class as instructor. Both participants should exit. Check attendance as instructor and play the saved clip as student from `/live`. Confirm the old room URL cannot rejoin.
- [ ] **Check access.** In a separate live session test removal and try rejoining. A signed-in, unenrolled account should also be denied even with the direct link.

If preview works but joining fails, check the server values for LIVEKIT_URL,
LIVEKIT_API_KEY and LIVEKIT_API_SECRET, then restart Express. If chat works without media,
check browser permissions, audio autoplay and the LiveKit network interface. If the camera is
busy in the second profile, turn it off in the first or use a second input.

**Scope.** Browser recording stops around 110 MiB or 12 minutes. Chat, hands and polls are
temporary and use one Node process. Test real networks, HTTPS/WSS, TURN and capacity
before deployment. See the [implementation and automated browser test guide](docs/Live-Classroom.md)
for the two-user Playwright script and deployment considerations.

---

## 🛠️ Installation & Setup

### Prerequisites
- Node.js 22.12+ recommended
- MongoDB (local or Atlas)
- Stripe test account for paid checkout
- Cloudinary account for course media uploads

### Backend

```bash
cd OpenCampus/server
npm install
cp -n .env.example .env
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

### Further learning tools
- Provider-backed AI lesson summaries and study notes.
- RAG course assistant grounded in enrolled course content.
- AI-generated quizzes and flashcards.
- Semantic course search and recommendations.

### Also planned
- Instructor payout workflows.
- Coupons and discounts.
- Password reset, rate limiting, and account lockout.
- MongoDB-backed integration/E2E tests and protected/signed media delivery.

For larger live classes, validate SFU bandwidth, shared room state and long-form recording.

---

## 📚 Documentation

- `docs/feature-roadmap.md` — phased feature plan
- `docs/implementation-status.md` — current feature matrix
- `docs/implementation-guide.md`, `docs/architecture.md`, `docs/decisions.md`
- `docs/database-design.md` — schemas and indexes
- `docs/api-audit.md`, `docs/security-audit.md`, `docs/testing-strategy.md`
- `docs/ai-integration.md` — AI integration notes

---

## 📝 License

This project is licensed under the ISC License.

---

## 🙋 Support

For issues or questions, open an issue in the **OpenCampus** repository.

---

**OpenCampus — a modern, moderated, payment-ready LMS built for learning at scale.**
