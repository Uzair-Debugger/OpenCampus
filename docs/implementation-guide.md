# Implementation Guide for Future Developers and Coding Agents

## Purpose

This guide is the working convention for extending the LMS. It is paired with
the audit and roadmap in this `docs/` directory.

## Mandatory Rules

1. Inspect actual code before adding a feature.
2. Do not assume mock UI is implemented backend functionality.
3. No feature implementation without tests.
4. No schema or migration without backup and rollback planning.
5. No provider secret in React or source control.
6. No direct course, user, enrollment, or progress authority from the client.
7. Update implementation status and relevant docs with code changes.
8. Preserve existing working technologies unless there is a strong reason.
9. Prefer incremental work over rewrites.
10. Do not add dependencies before defining the smallest justified need.

## Project Conventions

### Frontend

- React components use existing aliases (`@`).
- Keep feature state close to the feature.
- React Context remains for small global state until server-state needs justify
  React Query or a comparable library.
- Use existing UI primitives and Tailwind patterns.
- Every async UI needs loading, success, empty, failure, and retry behavior.
- Add keyboard and accessibility labels.

### Backend

- Express routes should contain HTTP mapping and middleware, not large domain logic.
- Controllers should validate inputs, call services, and shape responses.
- Services own business workflows such as enrollment, grading, and publishing.
- Mongoose models own schema constraints and indexes.
- Provider SDK calls stay behind helper or service boundaries.
- Avoid cross-controller duplicate database logic.

## API Conventions

### Routes

- Use `/api/*` for new versioned feature families.
- Preserve legacy routes only during migration.
- Use `GET`, `POST`, `PATCH`, `PUT`, and `DELETE` consistently.
- Paginate list endpoints.
- Use stable JSON success/error shapes.

### Identity

- Authenticated identity comes from `req.user`.
- Never use a client `userId` as authority.
- For payment, enrollment, progress, and submissions, derive user identity from
  the JWT.

### Authorization

Every mutation should verify:

1. Authentication.
2. Role or permission.
3. Ownership or enrollment.
4. Resource existence.
5. Valid state transition.

### Validation

- Validate before database/provider operations.
- Enforce limits and enums in Mongoose and request validation.
- Return field-level details for validation errors.
- Normalize email and ObjectId values.

## Database Conventions

- Use ObjectId references rather than String IDs for new entities.
- Add indexes for every common lookup and unique relationship.
- Use canonical entities rather than duplicated arrays.
- Migration scripts must be reversible or have a documented rollback.
- No big-bang migration.
- Test migration against an anonymized copy.
- Do not delete legacy fields until reads/writes and reconciliation are verified.

## Component Conventions

- Keep components focused.
- Use descriptive names rather than generic `data`.
- Derive keys from stable IDs.
- Avoid console logging.
- Add empty/loading/error states.
- Use buttons, dialogs, and inputs consistently.
- Do not expose private/provider fields.

## Media and Upload Conventions

- Validate MIME and size server-side.
- Use signed/direct provider uploads where possible.
- Clean temp files.
- Store provider ID and status.
- Verify owner on delete.
- Check enrollment for private lesson URLs.
- Keep preview URLs explicit.

## Payment Conventions

- Load course and price server-side.
- Bind order to JWT identity.
- Verify provider status and amount.
- Make capture idempotent.
- Create canonical Enrollment only after confirmed capture.
- Never trust client payment status.

## Assessment Conventions

- Calculate quiz scores server-side.
- Never return correct answers to quiz-takers before release.
- Store attempts and submission history.
- Enforce time/attempt/deadline rules server-side.
- Validate grade range against max score.
- Send notifications after confirmed grade events.

## AI Conventions

- Providers and secrets remain server-side.
- Human approval is required for published AI content.
- RAG retrieval must be course/enrollment-scoped.
- Validate provider JSON output with schemas.
- Store source IDs for citations.
- Limit tokens and user/provider usage.
- Mark AI-assisted content.
- Core LMS features must not depend on provider availability.

## Testing Requirements

Before marking a feature complete:

1. Add focused unit tests for pure business logic.
2. Add integration/API tests for protected workflows.
3. Add frontend tests for state and form behavior.
4. Add E2E coverage for critical cross-page workflows.
5. Run lint/build/test commands.
6. Test unauthorized, empty, failure, and duplicate states.

Feature is not complete until runtime behavior is verified.

## Documentation Update Rules

Every implementation update should include:

- Feature ID in `implementation-status.md`.
- Status and tested/verified evidence.
- API changes in `api-audit.md`.
- Schema changes in `database-design.md`.
- Security implications in `security-audit.md`.
- Decision changes in `decisions.md` as an ADR.
- Roadmap status in `feature-roadmap.md`.
- Relevant architecture diagram updates.

## Feature Implementation Workflow

1. Select one roadmap phase and feature ID.
2. Read related audit/docs.
3. Identify actual files and runtime dependencies.
4. Define acceptance criteria and test cases.
5. Implement schema changes using migration plans.
6. Implement backend validation/auth/service logic.
7. Implement frontend workflow.
8. Add tests.
9. Run build/lint/tests.
10. Update status docs.
11. Document unresolved runtime verification.

## Git and Commit Conventions

- Use small, reviewable commits.
- One coherent feature or fix per commit.
- Commit message format:
  - `feat(lms): add canonical enrollment`
  - `fix(auth): enforce account status`
  - `docs(api): document progress endpoints`
  - `test(auth): cover middleware roles`
- Do not commit secrets or environment files.
- Do not commit generated build artifacts or dependency directories.
- Add `Co-authored-by: Copilot <...>` only when repository policy requires
  commit creation, and only if explicitly authorized.

## Current Highest-Priority Task

The first implementation task is **Phase 0: Security and Baseline
Correctness**:

1. Environment/startup validation.
2. Consistent authentication and authorization.
3. Remove client IDs as authority.
4. Standardized API errors and validation.
5. Auth and protected-route integration tests.
