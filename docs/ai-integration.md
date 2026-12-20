# AI Integration Architecture

## Summary

AI should augment verified LMS content rather than replace course instruction.
The existing repository has no AI provider integration or document/vector
pipeline. AI features should be added incrementally after enrollment,
course ownership, structured lessons, and resource storage are reliable.

Recommended provider strategy:

- Use one provider-agnostic HTTP client initially.
- Keep provider credentials on the server.
- Use a smaller model for classification, summaries, and flashcards.
- Use a stronger chat model only for RAG answers and instructor assistance.
- Set server-side quotas and per-request token limits.
- Cache deterministic or expensive results.
- Cite retrieved course sources for student-facing answers.

Do not expose API keys to React, store raw prompts containing secrets, or send
student data to a provider before consent and privacy controls are configured.

## Priority Model

| Priority | Feature | Reason |
|---|---|---|
| P1 | AI lesson summarization | Low latency, limited data, clear educational value |
| P1 | AI instructor assistant | Reusable draft workflow; human remains final editor |
| P1 | AI quiz generator | Strong portfolio value; requires strict validation and review |
| P1 | RAG course assistant | Highest student value, but requires ingestion pipeline |
| P2 | Semantic course search | Useful after search metadata and embeddings exist |
| P2 | AI study assistant | Can share chat/provider infrastructure with RAG |
| P2 | Flashcard generator | Useful after lesson summaries and source spans exist |
| P3 | Personalized recommendations | Requires sufficient learning events and enrollment data |

## 1. AI Course Assistant

### Purpose

Answer student questions using a specific course, lesson, or document while
clearly identifying source passages. It reduces repeated instructor questions
and keeps answers within the course context.

### User Workflow

1. Student opens an enrolled course.
2. Student selects the course assistant or asks on a lesson page.
3. Server verifies the course and enrollment.
4. Server retrieves relevant course chunks.
5. Model answers using retrieved context.
6. UI shows an answer, source lesson/document, and confidence or limitations.
7. The answer can be copied or reported.

### Required Data

- User and course identifiers.
- Enrollment state.
- Published lesson text, summaries, and documents.
- Lesson or document chunks with source metadata.
- Retrieval embeddings.
- Chat history associated with the user and course.
- Safety and moderation events.

### Technical Architecture

```mermaid
flowchart LR
    A[Student UI] --> B[Chat API]
    B --> C[Enrollment Authorization]
    C --> D[Retriever]
    D --> E[Vector Store]
    D --> F[Course Metadata]
    E --> G[Prompt Builder]
    F --> G
    G --> H[LLM Provider]
    H --> B
```

Recommended:

- Store embeddings in MongoDB initially if a small index is sufficient.
- Move to a managed vector store only as query volume or chunk size grows.
- Retrieve only chunks owned by the requested course.
- Prompt the model to refuse unsupported claims and cite source IDs.
- Store the answer plus source IDs, not hidden provider credentials.

### Suitable Models or Providers

- OpenAI GPT-4.1-mini or an equivalent smaller provider model.
- Azure OpenAI for enterprise-style deployment.
- Anthropic Claude for provider diversity.
- Gemini for Google-oriented deployments.
- Open-source/local models only when infrastructure and moderation can be
  operated safely.

Provider choice should be configurable by environment, not hardcoded in UI or
controller code.

### API Integration Requirements

- Server-side HTTPS chat/completions or provider SDK.
- Environment variables for provider key and model name.
- Request timeout, retry with backoff, and provider error mapping.
- Token limits and output length limits.
- Optional streaming via server-sent events or WebSocket.
- Usage and latency logging.

Example route family:

- `POST /api/ai/courses/:courseId/chat`
- `GET /api/ai/courses/:courseId/chat/history`
- `POST /api/ai/courses/:courseId/chat/feedback`

### Estimated Complexity

**Medium-High**:

- Low without RAG: 2-4 days.
- Production RAG with citations and moderation: 1-3 weeks.

### Cost Implications

- Input embedding cost for indexing.
- Input cost for course chunks and user chat history.
- Output token cost per answer.
- Optional vector storage cost.
- Streaming infrastructure cost.

Control cost through retrieval limits, short chat history, caching, and
per-user/per-course daily quotas.

### Privacy and Security

- Require enrollment and published-course access.
- Filter private instructor-only content.
- Minimize course context sent to the provider.
- Separate consent for provider processing if required.
- Redact names, emails, payment data, and secrets.
- Add moderation and abuse reporting.
- Avoid training providers on LMS data unless the contract explicitly permits it.
- Define retention and deletion for chat history.

## 2. RAG-Based Learning Assistant

### Purpose

Ground study answers in uploaded transcripts, PDF documents, slides, and lesson
summaries instead of relying on model memory.

### User Workflow

1. Instructor or admin uploads a learning resource.
2. Server validates and stores the resource.
3. Background worker extracts text and creates chunks.
4. Worker creates embeddings and records chunk source metadata.
5. Student asks a question in an enrolled course.
6. Retriever finds relevant chunks.
7. Assistant answers with citations.

### Required Data

- Lesson resources and transcripts.
- PDF, text, slide, or HTML extraction output.
- Chunk text, position, course, lesson, visibility, and checksum.
- Embeddings.
- Ingestion status and errors.
- Citation metadata.

### Technical Architecture

- Object storage or Cloudinary for source files.
- Multer or signed upload for ingestion.
- Queue worker for extraction, chunking, embedding, and indexing.
- Text extractor appropriate to each file type.
- MongoDB or a vector extension/provider for retrieval.
- RAG service shared by course chat, summarization, and quiz generation.

Only public or enrollment-visible course content should enter the student
retrieval index. Course deletion or publication changes should remove or disable
its chunks.

### Suitable Models or Providers

- Embedding: OpenAI `text-embedding-3-small` or equivalent.
- Generation: GPT-4.1-mini, Claude Haiku, or Gemini Flash.
- PDF extraction: provider service or a vetted local parser.
- OCR: provider vision/OCR only when documents require it.

### API Integration Requirements

- Provider API for embeddings.
- Provider API for chat completion.
- Internal job API/queue events.
- Resource delete and re-index endpoints.
- Retry and dead-letter handling.

### Estimated Complexity

**High**: approximately 2-5 weeks for a reliable baseline.

### Cost Implications

- One-time indexing cost per document.
- Re-index cost for every changed document.
- Embedding storage and vector queries.
- Chat generation cost.
- Worker compute and source storage.

### Privacy and Security

- Virus and MIME-type validation.
- Enrollment-aware retrieval.
- Source access validation before downloads.
- Encryption at rest and HTTPS in transit.
- Data retention and deletion.
- Avoid indexing student submissions unless explicitly configured.

## 3. AI Quiz Generator

### Purpose

Generate instructor draft quizzes from lesson transcripts or course documents.
It saves preparation time but must never publish unreviewed questions.

### User Workflow

1. Instructor opens a course lesson or document.
2. Instructor chooses question count, difficulty, and question types.
3. Server retrieves or accepts lesson source text.
4. Model produces structured JSON questions.
5. Instructor previews and edits questions.
6. Instructor publishes or rejects the draft.

### Required Data

- Lesson text or transcript.
- Course level and learning objectives.
- Question count and difficulty.
- Supported question schema.
- Instructor and course ownership.

### Technical Architecture

- Structured-output or JSON schema mode.
- Server-side schema validation.
- Minimum and maximum source text limits.
- RAG retrieval for large lessons.
- Draft `QuizDraft` entity or temporary persistence.
- Instructor review UI.

### Suitable Models or Providers

- GPT-4.1-mini or Claude/Gemini equivalent for structured generation.
- Smaller models only if JSON reliability is verified.

### API Integration Requirements

- `POST /api/ai/courses/:courseId/quiz-drafts`
- Provider structured completion.
- Validation for options, correct answer index, and point values.
- Replace/no-repeat request controls.

### Estimated Complexity

**Medium**: approximately 3-7 days for reliable single-choice/multiple-choice
draft generation.

### Cost Implications

Limited by source text size and question count. Cache drafts and use smaller
models. Do not auto-call a provider repeatedly for the same source.

### Privacy and Security

- Restrict to course owners/admins.
- Send only the selected lesson context.
- Never publish output without instructor confirmation.
- Store source IDs for traceability.
- Prevent prompts in lesson content from overriding system instructions.

## 4. AI Lesson and Document Summarization

### Purpose

Create concise lesson previews and study summaries while preserving source
references.

### User Workflow

1. Instructor generates a summary after uploading a lesson.
2. UI shows sections and key terms.
3. Instructor edits and approves.
4. Students view the approved summary with a link to the source.

### Required Data

- Transcript or extracted document text.
- Lesson title and objectives.
- Target length and audience level.
- Source chunk IDs.

### Technical Architecture

- Map-reduce summarization for long content.
- Cached summary keyed by course, lesson, and content checksum.
- Structured output containing summary, key terms, and source references.
- Background job for long documents.

### Suitable Models or Providers

- Small or fast models for summaries.
- Stronger models only for complex technical or cross-document summaries.

### API Integration Requirements

- `POST /api/ai/lessons/:lessonId/summaries`
- Provider completion API.
- Queue and status for long-running jobs.
- Re-generation endpoint invalidating old cache.

### Estimated Complexity

**Low-Medium**: approximately 2-5 days.

### Cost Implications

Low relative to chat. Cost is mainly input tokens and re-generation.

### Privacy and Security

- Restrict generation to course owners.
- Validate summaries before public display.
- Invalidate on source content changes.
- Log the source checksum and generated-by user.

## 5. AI Study Assistant

### Purpose

Explain concepts at the student's current level and provide practice prompts
without directly solving graded assessments.

### User Workflow

1. Student requests a beginner or exam-focused explanation.
2. Server verifies course enrollment.
3. Retriever obtains relevant course context.
4. Assistant explains, gives examples, and asks a comprehension question.
5. UI avoids revealing protected quiz or exam answers.

### Required Data

- Course context.
- Student-selected level.
- Conversation history.
- Progress and assessment metadata.
- Learning resource embeddings.

### Technical Architecture

Reuse the RAG chat service and add prompt modes:

- Explain simply.
- Give examples.
- Create practice questions.
- Review misconceptions.
- Summarize key points.

### Suitable Models or Providers

Same provider tier as the course assistant, with a small model as default.

### API Integration Requirements

- Reuse `/api/ai/courses/:courseId/chat`.
- Add optional `mode` and `lessonId`.
- Server-side answer policy for assessments.

### Estimated Complexity

**Medium**; relatively low if RAG chat already exists.

### Cost Implications

Similar to the course assistant. Shared caching and chat limits reduce cost.

### Privacy and Security

- Same enrollment and content rules as course chat.
- Do not reveal hidden assessment answers.
- Retain only the minimum needed chat history.
- Add guardrails for self-harm, cheating, and unsafe requests.

## 6. AI Flashcard Generator

### Purpose

Create revision cards from approved lesson summaries or source chunks.

### User Workflow

1. Student selects a lesson or instructor selects a course.
2. Server retrieves approved source text.
3. Model creates question/answer cards.
4. Student reviews and studies cards.
5. Optional spaced-repetition scheduling adjusts card order.

### Required Data

- Lesson text or summary.
- Source chunk IDs.
- Card difficulty and topic.
- Student review state.
- Optional spacing/review timestamps.

### Technical Architecture

- Structured JSON card output.
- Deduplicate cards by normalized question text.
- Store card source metadata.
- Optional spaced-repetition fields per student.

### Suitable Models or Providers

Small structured-output models are sufficient.

### API Integration Requirements

- `POST /api/ai/lessons/:lessonId/flashcards`
- `GET /api/flashcards/:lessonId`
- `POST /api/flashcards/:id/review`

### Estimated Complexity

**Low-Medium**.

### Cost Implications

Low, especially with cached summaries. Larger card volume is primarily storage
and database work rather than provider cost.

### Privacy and Security

- Course owner authorization for generation.
- Enrollment authorization for student access.
- Source citation for every card.
- Prevent private instructor data from entering student cards.

## 7. AI Instructor Assistant

### Purpose

Draft course outlines, objectives, assignments, lesson plans, rubrics, and
feedback templates. It accelerates instructor work without bypassing review.

### User Workflow

1. Instructor provides course topic and target level.
2. Server validates course ownership.
3. Assistant generates an editable draft.
4. Instructor edits, accepts, or rejects sections.
5. Accepted content is saved in normal LMS entities.

### Required Data

- Course metadata.
- Existing curriculum.
- Learning objectives.
- Target level and language.
- Uploaded course documents.
- Instructor prompt and feedback.

### Technical Architecture

- Course-context retrieval.
- Structured output for outline, objectives, assignment, and rubric sections.
- Explicit draft versioning.
- Normal LMS mutations after human approval.
- Audit fields identifying AI-assisted content.

### Suitable Models or Providers

- GPT-4.1-mini or Claude/Gemini equivalent for planning.
- Stronger model only for complex cross-course curriculum design.

### API Integration Requirements

- `POST /api/ai/courses/:courseId/drafts/outline`
- `POST /api/ai/courses/:courseId/drafts/assignment`
- `POST /api/ai/courses/:courseId/drafts/rubric`
- Provider structured completion and moderation.

### Estimated Complexity

**Medium**.

### Cost Implications

Moderate per request. Cache course context and use compact curriculum summaries
to minimize prompt size.

### Privacy and Security

- Course ownership required.
- Mark AI-assisted drafts.
- Avoid sending student submissions unless instructors explicitly request
  feedback assistance.
- Human approval remains mandatory.
- Preserve instructor copyright and institutional policy.

## 8. Semantic Course Search

### Purpose

Find courses based on learner intent and meaning rather than exact category or
title matches.

### User Workflow

1. Student enters natural-language search, such as "beginner React API course."
2. Server embeds the query.
3. Retriever compares the query against course embeddings.
4. Results combine semantic score, category, level, price, and availability.
5. UI explains or labels matched attributes.

### Required Data

- Course title, subtitle, description, objectives, and category.
- Tags.
- Publication state.
- Embedding and source checksum.
- Index status.

### Technical Architecture

- Generate course embeddings on create/update/publish.
- Store and search embeddings using MongoDB vector search or a managed vector
  database.
- Combine keyword and vector matching for reliable baseline search.
- Re-rank with hard filters and recency.
- Fall back to MongoDB text or regex search if vector search is unavailable.

### Suitable Models or Providers

- OpenAI or equivalent embedding provider.
- MongoDB Atlas Vector Search if deployment supports it.
- External vector store only after the existing MongoDB becomes insufficient.

### API Integration Requirements

- Course embedding job.
- `GET /api/courses/search?q=...`.
- Provider embeddings API.
- Optional search analytics events.

### Estimated Complexity

**Medium**; approximately 1-2 weeks including reliable fallbacks.

### Cost Implications

- Low embedding cost per course.
- Re-index only on significant course changes.
- Storage and vector-query cost after scale.

### Privacy and Security

- Index only published courses.
- Exclude private or archived course text.
- Prevent result leakage based on unpublished status.
- Log search terms without unnecessary personal data.

## 9. Personalized Learning Recommendations

### Purpose

Suggest courses or lessons based on learner progress, category behavior, and
explicit interests.

### User Workflow

1. Student completes or progresses through courses.
2. Server records course/category, lesson, score, and completion events.
3. Recommendation service calculates eligible suggestions.
4. Student sees explainable recommendations.
5. Student can dismiss or report an irrelevant result.

### Required Data

- Enrollment and completion history.
- Lesson progress and quiz results.
- Category/tag affinity.
- Explicit interests.
- Course publication status.
- Search and click interactions.

### Technical Architecture

Start with a deterministic hybrid recommender:

```text
score =
  category affinity
  + tag similarity
  + completed-course gap
  + recency
  - already-enrolled penalty
  - low-rated course penalty
```

Move to embeddings or collaborative filtering only after meaningful data exists.
Use batch jobs for ranking; do not call an LLM for every course recommendation.

### Suitable Models or Providers

- No generative model required for the MVP.
- Embedding provider for semantic course similarity.
- Mongoose aggregation or a scheduled analytics job.
- Optional ML pipeline after event volume justifies it.

### API Integration Requirements

- `GET /api/recommendations/courses`
- `GET /api/recommendations/lessons`
- Event ingestion for progress and search.
- Batch recomputation and cache.

### Estimated Complexity

**Medium-High** for quality, but **Low** for a deterministic MVP.

### Cost Implications

- Low for rule-based ranking.
- Storage and batch compute increase with events.
- Provider embedding cost only if semantic similarity is used.
- Avoid training managed ML systems until dataset volume is proven.

### Privacy and Security

- Use aggregate or pseudonymized event data where possible.
- Give users a way to reset interests or hide recommendations.
- Do not infer sensitive attributes.
- Exclude protected or high-risk decisions.
- Publish recommendations only for accessible courses.

## Cross-Cutting Implementation

### Backend Modules

```text
server/
  ai/
    ai-client.js
    prompt-guard.js
    rag-service.js
    embedding-service.js
    usage-service.js
  jobs/
    index-document.js
    generate-summary.js
    generate-quiz-draft.js
  routes/
    ai-routes.js
```

This is a recommended structure. It should not be created until its first
provider-backed feature is implemented.

### Suggested Data Entities

- `AIUsage`: provider, model, user, feature, input/output tokens, cost estimate,
  status, and timestamp.
- `AIJob`: feature, source, status, result, error, and audit fields.
- `CourseChunk`: course, lesson/resource, text, embedding, source metadata,
  visibility, and checksum.
- `QuizDraft`: course, instructor, source, questions, status, and approval state.
- `AIChatMessage`: user, course, role, content, source IDs, and moderation state.
- `Flashcard`: lesson, question, answer, source, and review state.

### API Conventions

- Require authentication for all AI mutations and chat.
- Verify course enrollment or course ownership server-side.
- Return stable error codes for provider timeout, quota, moderation, and invalid
  output.
- Use bounded request sizes and output lengths.
- Add idempotency keys for expensive generation calls.
- Mark provider-generated content in the database.

### Safety Rules

- Never let retrieved text override system instructions.
- Reject or sanitize prompt-injection patterns in uploaded content.
- Require instructor approval for published AI-generated course content.
- Add an explicit "AI can make mistakes" label.
- Provide source references for learning answers.
- Allow users to report harmful or inaccurate answers.
- Never allow AI to assign final grades or account restrictions alone.

## Recommended Rollout

### Phase 1: Low-Risk Instructor Tools

1. Lesson summarization.
2. Quiz draft generation.
3. Instructor outline and assignment drafts.
4. Usage tracking and cost budgets.

**Acceptance criteria**

- Only course owners can generate drafts.
- Every output is validated as JSON.
- Every output remains a draft until approved.
- Provider failures return a meaningful client state.

### Phase 2: Student RAG Assistant

1. Resource ingestion and chunking.
2. Embedding and retrieval.
3. Enrollment-authorized course chat.
4. Citations and feedback.
5. Usage limits and chat retention.

**Acceptance criteria**

- Student cannot retrieve another course's content.
- Responses include source IDs.
- Deleted or unpublished resources are not retrieved.
- Provider and vector-store failures do not expose private course data.

### Phase 3: Discovery and Personalization

1. Semantic course search.
2. Deterministic course recommendations.
3. Flashcards.
4. Study assistant modes.

**Acceptance criteria**

- Search and recommendations include only published, accessible courses.
- Rule-based recommendations are explainable.
- User feedback can correct poor recommendations.
- Analytics do not infer sensitive traits.

## Go/No-Go Criteria

Before enabling a paid provider in production:

- The LMS has reliable enrollment and course-ownership checks.
- Uploaded content has extraction and retention policies.
- Usage quotas and provider budgets are configured.
- Logging excludes secrets and unnecessary personal data.
- Provider output is schema-validated.
- Instructor or student-facing outputs have review and reporting flows.
- A provider outage does not block core LMS workflows.

## Phase 5 Implementation Update (2026-12-20)

Phase 5 implemented the low-risk instructor tools first, then RAG
ingestion/retrieval/chat, then search/recommendations. The implemented scope
stays within the server-side adapter boundary defined in ADR-006 and follows
ADR-007 for deterministic discovery.

### Implemented boundaries

- `server/config/ai-config.js` selects the provider/model and limits from
  server environment variables. `server/services/ai/provider-adapter.js` is the
  only provider HTTP boundary and never returns credentials to callers.
- `server/services/ai/ai-service.js` enforces course ownership for instructor
  generation and canonical Enrollment/published-course access for student
  study/chat. It records `AiUsage` events with tokens, latency, cost metadata,
  status, and error codes.
- `AiDraft` stores generated summaries, quizzes, outlines, assignments,
  rubrics, and flashcards as drafts with source IDs and creator metadata.
  Normal LMS content is not mutated until an owner/admin explicitly approves a
  draft; no AI auto-publish path exists.
- `AiResource` and `AiResourceChunk` store extracted text, offsets, checksums,
  active state, source metadata, and optional embeddings. Publish/unpublish
  transitions call `syncCourseResourceVisibility` so unavailable content is
  excluded from retrieval.
- RAG retrieval filters by course ID, active chunks, and published-visible
  resources. The chat prompt treats source content as untrusted data, refuses
  assessment-answer requests, cites source IDs, and states insufficient context
  when retrieval is weak.
- `AiChatMessage` retains only the user/assistant content needed for a short
  course-scoped history, citations, and status. Users can clear their own
  history and report assistant messages.
- Semantic search is currently a published-course keyword/filter baseline with
  optional embedding support and safe fallback. Recommendations are
  deterministic category/level affinity from canonical Enrollment/Course data
  and exclude inaccessible or already-enrolled courses.

### Deferred within LMS-15

- No live classroom, WebSocket, or real-time messaging feature was added.
- No external vector database was added; MongoDB-compatible chunk retrieval is
  used, with embeddings optional.
- No background queue/Redis was introduced (ADR-005); indexing is synchronous
  and bounded by text/chunk limits.
- Course metadata embeddings are not stored yet; semantic search remains a
  keyword-first hybrid fallback until query volume justifies the added index.
