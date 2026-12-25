# OpenCampus Option B demo

Use Node 24 and a local MongoDB 7 instance listening on 127.0.0.1:27017. The demo uses synthetic identities and simulated orders. Keep the demo private. No real charges or mail delivery are needed.

## Run the server

From the project root, use a fresh shell with no production credentials loaded.

```bash
cd server
npm ci
export DEMO_DB=opencampus_demo
export MONGO_URI="mongodb://127.0.0.1:27017/$DEMO_DB"
export JWT_SECRET="$(openssl rand -hex 32)"
export CLIENT_URL=http://localhost:5173
export PORT=5000
read -rs -p "Choose a demo password of at least 16 characters: " DEMO_PASSWORD
export DEMO_PASSWORD
npm run seed:campus
npm start
```

The seed script accepts only an empty database named opencampus_demo or opencampus_demo followed by an underscore and lowercase letters or digits. It overrides the database name in MONGO_URI with DEMO_DB. Keep the server URI and DEMO_DB aligned. On later launches skip the seed step. If a partial run fails, select a fresh suffix. No user database is cleared by the seeder.

In a second shell from the root, run these commands.

```bash
cd client
npm ci
npm run dev -- --port 5173 --strictPort
```

Visit http://localhost:5173/auth and use the demo password with any of these accounts.

| Account | Workflow |
| --- | --- |
| instructor@example.com | Review student progress, grade submissions and build courses. Use a built-in cover and text lessons to avoid external uploads. |
| admin@example.com | Review pending courses, manage users and enrollments, inspect audit events and platform metrics. |
| student1@example.com | Resume coursework, take quizzes and view an issued certificate. |
| student12@example.com | Enroll in User Experience Design and complete the free course. |

The initial database contains 14 accounts, 6 courses, 27 enrollments, 21 simulated confirmed orders worth $903 and linked progress, assessments, discussions, notifications, reviews and certificates. Initial analytics use a rolling 30-day window. Admin approval removes the course from the default In review filter. Choose Published to see it.

For external uploads, set the three Cloudinary variables listed in server/.env.example in the server environment. Use rotated credentials. Replacing or removing a video detaches it from the draft without deleting a remote asset before the course is saved. Unused uploads may require provider cleanup.

## Repeat the checks

From server run npm test and npm run check:campus. The second command starts a temporary local HTTP server, seeds a randomly named local MongoDB database, exercises role checks, enrollment, lesson completion, submission, grading, a timed quiz, certification, verification and analytics, then drops only its own temporary database. It never targets the supplied Atlas URL. From client run npm run build.

## Verification scope

The build and 87 server tests passed. Chromium checks used live local APIs at 320, 390, 768 and 1440 pixels. The instructor created a draft with a text lesson and built-in cover, reopened it and submitted it for review. A saved grade persisted on reload. An admin approved the course and verified its published status. All eight admin tabs were opened. A temporary PNG and MP4 were uploaded through the authenticated media route to Cloudinary and removed. The screenshot gallery uses the initial data before these workflow changes.

The Atlas SRV record failed DNS resolution. No hosted records were changed. Real Stripe checkout and webhooks, external AI, mail delivery, every individual destructive action and production load were not verified. The roster is filtered and paginated in the browser after fetching the instructor's records. Large deployments should paginate this endpoint on the server.
