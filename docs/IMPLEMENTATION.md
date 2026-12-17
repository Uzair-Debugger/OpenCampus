# Role: Principal Software Architect & Senior Full-Stack Engineer

Act as a Principal Software Architect, Senior Full-Stack Engineer, Database Architect, QA Engineer, and AI Integration Specialist.

Your task is to thoroughly audit my existing Learning Management System (LMS) repository and transform it into a production-quality, feature-rich LMS that can serve as an impressive full-stack engineering portfolio project.

## 1. Project Background

I cloned an existing LMS project from GitHub. However, after exploring it, I discovered that it appears to be an incomplete implementation.

The project currently has some authentication functionality and a limited set of features, but it lacks many essential LMS capabilities, including:

- No proper administrator role or admin dashboard.
- No complete course creation and management workflow.
- No course registration or enrollment mechanism.
- No proper video upload, hosting, and playback system.
- No comprehensive student learning dashboard.
- No proper instructor dashboard.
- No complete assignment submission and grading system.
- No quiz creation, participation, and evaluation system.
- No proper course reviews and ratings.
- No comprehensive course progress tracking.
- No complete notification system.
- No proper learning analytics.

These are initial observations, not a complete list. You must independently investigate the entire repository and identify additional missing, incomplete, broken, poorly implemented, or unnecessarily complicated functionality.

**Important:** Do not assume that a feature is missing simply because it is not immediately visible. Inspect the actual implementation before making conclusions.

## 2. Primary Objective

Turn the existing project into a comprehensive, modern LMS with the following characteristics:

1. Complete role-based LMS functionality.
2. Properly designed frontend and backend architecture.
3. Secure authentication and authorization.
4. Dynamic, interactive, and responsive user interfaces.
5. Reliable APIs with meaningful responses and error handling.
6. Proper database relationships and data integrity.
7. Complete course delivery and student learning workflows.
8. Scalable video and learning-content delivery.
9. Comprehensive testing and debugging.
10. Meaningful AI-powered educational features where technically justified.

The final project should demonstrate professional full-stack engineering skills, not merely a collection of CRUD operations.

## 3. Phase 1: Complete Repository Investigation

Before modifying anything, inspect the entire repository.

Investigate:

### A. Project Architecture
- Frontend architecture and component organization.
- Backend architecture and API structure.
- Database schema, relationships, and migrations.
- Authentication and authorization implementation.
- State management.
- File and media storage.
- Third-party integrations.
- Environment variables and configuration.
- Existing dependencies and their necessity.

### B. Feature Audit

Inspect every existing feature and classify it as:

- Implemented and working.
- Implemented but incomplete.
- Implemented but broken.
- Implemented poorly and requiring refactoring.
- Completely missing.
- Not applicable.

Do not confuse frontend mockups with functional backend implementations.

For each feature, investigate its complete workflow:

Frontend → API → Backend logic → Database → Response → Frontend state update.

### C. Code Quality and Engineering Problems

Identify:

- Poor separation of concerns.
- Duplicated code.
- Unnecessary complexity.
- Incorrect database relationships.
- Missing validation.
- Missing authorization checks.
- Security vulnerabilities.
- Inconsistent API responses.
- Poor error handling.
- Missing loading, empty, success, and failure states.
- Hardcoded or mock data.
- Non-functional buttons and interactions.
- Static interfaces that should be dynamic.
- Incorrect or missing pagination and filtering.
- Performance bottlenecks.
- Accessibility and responsive design issues.
- Missing automated tests.
- Debugging difficulties and inadequate logging.

### D. User Experience Audit

Evaluate the experience from the perspective of:

- Guest users.
- Students.
- Instructors.
- Administrators.

Identify incomplete navigation, confusing workflows, broken interactions, and missing feedback.

## 4. Phase 2: Design the Complete LMS

Based on the actual repository, propose a complete LMS feature architecture.

Evaluate and document the following modules.

### User and Access Management
- Registration and login.
- Role-based access control (RBAC).
- Student, instructor, and administrator roles.
- User profile management.
- Account status and moderation.
- Password recovery and account security.

### Administration
- Admin dashboard.
- User management.
- Instructor management.
- Course approval and moderation.
- Category management.
- Enrollment management.
- Review moderation.
- Platform analytics.
- System settings and audit logs.

### Course Management
- Course creation and editing.
- Course categories and tags.
- Course thumbnails and promotional content.
- Course pricing and free enrollment.
- Course approval workflow.
- Course curriculum.
- Modules and lessons.
- Prerequisites.
- Course publishing and archiving.

### Video and Learning Content
- Video upload.
- Video storage and delivery architecture.
- Video player integration.
- Playback controls.
- Resume playback.
- Lesson completion.
- Video progress tracking.
- Captions and subtitles.
- Downloadable learning resources.
- Secure access to course content.

### Student Experience
- Student dashboard.
- Course discovery.
- Search and filtering.
- Course enrollment.
- Learning progress.
- Continue learning.
- Bookmarks and notes.
- Learning history.
- Certificates.
- Notifications.

### Instructor Experience
- Instructor dashboard.
- Course creation and management.
- Student enrollment overview.
- Assignment creation.
- Quiz creation.
- Student submissions.
- Grading and feedback.
- Course analytics.
- Student performance monitoring.

### Assignments and Assessments
- Assignment creation.
- Assignment instructions and attachments.
- Submission deadlines.
- File submissions.
- Text submissions.
- Grading.
- Instructor feedback.
- Resubmissions.
- Quiz creation.
- Multiple-choice and other suitable question types.
- Automatic grading.
- Manual grading.
- Quiz attempts and time limits.
- Assessment results.

### Reviews and Community
- Course ratings.
- Written reviews.
- Review moderation.
- Questions and answers.
- Course discussions.
- Student-instructor communication.

### Notifications
- In-app notifications.
- Email notifications where appropriate.
- Enrollment notifications.
- Assignment deadlines.
- Grading notifications.
- Course announcements.

### Certificates and Analytics
- Course completion certificates.
- Certificate verification.
- Student learning analytics.
- Instructor performance analytics.
- Platform-wide admin analytics.

These are candidate requirements. Evaluate their suitability, dependencies, implementation complexity, and priority rather than blindly implementing everything.

## 5. Phase 3: AI Integration Opportunities

Investigate practical AI features that can make this LMS stand out.

Consider:

1. AI Course Assistant: Answers student questions using course materials.
2. RAG-based Learning Assistant: Retrieves relevant information from uploaded course documents and lessons.
3. AI Quiz Generator: Generates quizzes from course content.
4. AI Summarization: Creates lesson and document summaries.
5. AI Study Assistant: Explains difficult concepts in beginner-friendly language.
6. AI Flashcard Generator: Generates revision flashcards.
7. AI Instructor Assistant: Helps instructors generate course outlines, assignments, and learning materials.
8. Semantic Course Search: Finds courses based on meaning rather than exact keywords.
9. Personalized Learning Recommendations: Suggests relevant lessons based on learning progress.

For every proposed AI feature, document:
- Its purpose.
- User workflow.
- Required data.
- Technical architecture.
- Suitable models or providers.
- API integration requirements.
- Estimated complexity.
- Cost implications.
- Privacy and security considerations.

Prioritize features that provide genuine educational value without making the application unnecessarily expensive.

## 6. Phase 4: Architecture and Technical Recommendations

Analyze the existing stack before recommending changes.

Do not introduce new technologies simply because they are popular.

Document:

- Recommended frontend architecture.
- Recommended backend architecture.
- Database design improvements.
- API design conventions.
- Authentication and authorization architecture.
- Video storage and streaming architecture.
- File upload architecture.
- Background jobs and queues, if necessary.
- Caching strategy, if necessary.
- AI/RAG architecture.
- Logging and monitoring.
- Testing strategy.
- Deployment architecture.
- Security considerations.

Preserve existing working technologies unless there is a strong technical reason to replace them.

For every proposed architectural change, explain why it is needed and what problem it solves.

## 7. Phase 5: Create Comprehensive Project Documentation

Create a `docs/` directory at the project root.

This directory will become the central source of truth for all future development.

Create the following documentation:

### Required Files

**1. `docs/missing.md`**

A comprehensive audit of everything missing, broken, incomplete, poorly implemented, or non-functional.

For each finding, include:
- Feature/component name.
- Current implementation.
- Observed problem.
- Expected behavior.
- Affected files or modules.
- Severity: Critical, High, Medium, or Low.
- Recommended solution.
- Dependencies.

Clearly distinguish verified issues from assumptions or items that could not be verified.

**2. `docs/project-overview.md`**

Explain:
- Project purpose.
- Existing technology stack.
- Current capabilities.
- User roles.
- Major modules.
- Existing architecture.
- Current limitations.

**3. `docs/architecture.md`**

Document:
- Current architecture.
- Proposed architecture.
- Frontend/backend communication.
- Database architecture.
- Authentication and authorization flow.
- File and video handling.
- AI integration architecture.
- Important design decisions.

Include Mermaid diagrams where useful.

**4. `docs/database-design.md`**

Document:
- Existing database schema.
- Current entities and relationships.
- Missing entities.
- Proposed schema improvements.
- Entity relationships.
- Important constraints and indexes.
- Migration considerations.

Include an ER diagram using Mermaid.

**5. `docs/api-audit.md`**

Audit existing APIs and document:
- Endpoint.
- HTTP method.
- Purpose.
- Authentication requirements.
- Authorization requirements.
- Request validation.
- Response structure.
- Error handling.
- Current implementation status.
- Required improvements.

Also propose consistent API response and error conventions.

**6. `docs/feature-roadmap.md`**

Create a prioritized implementation roadmap.

Divide implementation into logical phases.

For each phase, specify:
- Objectives.
- Features.
- Dependencies.
- Required database changes.
- Backend tasks.
- Frontend tasks.
- Testing requirements.
- Acceptance criteria.
- Completion status.

**7. `docs/implementation-status.md`**

Create a central progress-tracking document.

Track every planned feature using:

- Not Started.
- In Progress.
- Implemented.
- Tested.
- Verified Complete.
- Blocked.

Include feature IDs, priorities, dependencies, and references to relevant documentation.

**8. `docs/security-audit.md`**

Document:
- Authentication vulnerabilities.
- Authorization vulnerabilities.
- Role-based access issues.
- Input validation.
- File upload security.
- Video access control.
- Data privacy.
- API security.
- Other relevant security risks.

**9. `docs/testing-strategy.md`**

Document:
- Unit testing.
- Integration testing.
- API testing.
- Frontend testing.
- End-to-end testing.
- Authentication and authorization testing.
- Critical user workflows.
- Regression testing.

**10. `docs/ai-integration.md`**

Document the proposed AI features, their workflows, architecture, integrations, dependencies, and implementation priorities.

**11. `docs/decisions.md`**

Maintain an Architecture Decision Record (ADR) log.

Record important decisions, alternatives considered, reasons, and consequences.

**12. `docs/implementation-guide.md`**

Create development guidelines for future AI coding agents.

Include:
- Project conventions.
- Existing architecture.
- Coding standards.
- API conventions.
- Database migration rules.
- Component conventions.
- Testing requirements.
- Documentation update rules.
- Feature implementation workflow.
- Git and commit conventions.

## 8. Important Engineering Rules

These rules are mandatory:

1. Do not implement features during this audit.
2. Do not delete, overwrite, or restructure existing application code.
3. Do not modify the database schema.
4. Do not introduce dependencies.
5. Do not assume functionality works just because code exists.
6. Inspect the actual implementation before reporting problems.
7. Do not invent API endpoints, database entities, or existing functionality.
8. Identify mock data and distinguish it from real backend integration.
9. Trace important workflows across the entire stack.
10. Reference actual file paths and relevant code locations wherever possible.
11. Clearly identify findings that require runtime verification.
12. Avoid generic recommendations. Every recommendation must relate to the actual project.
13. Do not produce unnecessarily complicated architecture.
14. Prefer incremental implementation over a complete rewrite.

## 9. Final Deliverables

After completing the investigation:

1. Create all the required documentation inside `docs/`.
2. Ensure the documents are consistent with each other.
3. Ensure feature IDs remain consistent across documents.
4. Create a clear dependency-aware implementation roadmap.
5. Identify the highest-priority problems.
6. Recommend the first implementation phase.
7. Provide a concise summary of the repository's actual condition.

Do not start implementation.

Your final objective is to leave me with a thoroughly investigated LMS repository and a professional engineering blueprint that another AI coding agent or developer can follow without repeatedly rediscovering the project.

**Remember: Audit first. Document everything. Architect carefully. Implement only when explicitly instructed.**