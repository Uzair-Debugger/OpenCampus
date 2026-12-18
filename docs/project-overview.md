# Project Overview

## Purpose

This is a MERN Learning Management System for creating and purchasing courses,
watching lecture content, and tracking basic progress. It is also intended as a
full-stack engineering portfolio project.

## Existing Technology Stack

### Frontend

- React 18
- Vite
- React Router
- Tailwind CSS
- Radix UI primitives
- React Context
- Axios
- React Player
- Framer Motion and React Confetti

### Backend

- Node.js
- Express
- Mongoose/MongoDB
- bcryptjs
- JSON Web Tokens
- Multer
- Cloudinary
- Stripe Node SDK (Checkout + webhooks)
- dotenv
- CORS

## Current Capabilities

Verified or partially implemented:

- User registration and login.
- Student, instructor, and admin role values.
- JWT bearer authentication.
- Instructor course creation, edit, list, detail, and delete routes.
- Student catalog filtering and sorting.
- Course details and free-preview UI.
- Stripe Checkout order creation/capture with webhook finalization.
- Purchased-course list.
- Basic lecture progress marking and reset.
- Cloudinary upload/delete routes.
- Admin user list/dashboard and role/status updates.
- Assignment, quiz, review, notification, and analytics backend models/routes,
  some of which remain incomplete from a user-workflow perspective.

## User Roles

| Role | Purpose | Current UI/Backend State |
|---|---|---|
| Guest | Browse published catalog and preview allowed content | Published catalog and free-preview rules enforced server-side |
| Student | Discover, enroll, learn, submit, review, discuss, get notified | Enrollment, progress, assessments, reviews, discussions, notification center |
| Instructor | Create/manage courses and assessments | Course editor, modules, assignments, quizzes, grading, submit-for-review |
| Admin | Moderate users, courses, reviews, and platform | Dashboard, user/category/enrollment management, moderation queue, audit log |

## Major Modules

- Authentication and account management.
- Instructor course management.
- Student catalog and course details.
- Stripe Checkout order/capture.
- Purchases and course progress.
- Cloudinary media upload.
- Admin platform management.
- Assignment, quiz, review, notification, and analytics route families.

## Existing Architecture

```mermaid
flowchart LR
    Browser --> React[React/Vite UI]
    React --> Axios[Axios Service]
    Axios --> Express[Express API]
    Express --> Mongo[(MongoDB)]
    Express --> Cloudinary
    Express --> Stripe
```

React Context is used for auth and feature state. Express routes/controllers
perform most business logic directly, with Mongoose models. The architecture is
small enough to evolve incrementally.

## Current Limitations

- Legacy APIs and routes remain unevenly protected.
- Enrollment and progress relationships are duplicated.
- Course and progress schemas do not fully constrain data integrity.
- Media is not fully private or enrollment-bound.
- Completion rules and purchase verification need hardening.
- Frontend workflows for assignments, quizzes, notifications, and certificates
  are incomplete or absent.
- Automated tests cover only a small middleware subset.
- Audit, email, queue, caching, and AI services are absent.

## Source of Truth

Use these documents together:

- `missing.md`: verified audit findings.
- `architecture.md`: target architecture.
- `database-design.md`: target data model.
- `api-audit.md`: endpoint status.
- `feature-roadmap.md`: implementation sequence.
- `implementation-status.md`: progress matrix.
- `security-audit.md`: security backlog.
- `testing-strategy.md`: validation plan.
- `ai-integration.md`: AI boundary and priorities.
- `decisions.md`: architecture decisions.
- `implementation-guide.md`: coding conventions.
