const express = require("express");
const mongoose = require("mongoose");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const { validateObjectIdParam } = require("../middleware/validation");
const { errorResponse } = require("../middleware/http-middleware");
const ai = require("../services/ai/ai-service");

const router = express.Router();
router.use(authenticate);

function handleAiError(res, error) {
  const status = error?.status || 500;
  const code = error?.code || "AI_ERROR";
  const message = status >= 500
    ? (code === "AI_NOT_CONFIGURED" ? "AI is not configured on the server." : "AI service is temporarily unavailable. Please try again later.")
    : (error.message || "AI request failed");
  const details = Array.isArray(error?.details) ? error.details : undefined;
  if (status >= 500) {
    console.error(JSON.stringify({ level: "error", event: "ai_request_failed", code, message: error?.message, status }));
  }
  return errorResponse(res, status, code, message, details);
}

function requireIdempotencyKey(req) {
  const key = typeof req.body?.idempotencyKey === "string" ? req.body.idempotencyKey.trim().slice(0, 120) : "";
  return key;
}

router.post("/courses/:courseId/ingest/lesson", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const course = await ai.assertCourseOwner(req.user, req.params.courseId);
    const lessonId = typeof req.body.lessonId === "string" ? req.body.lessonId : "";
    const result = await ai.ingestCourseLesson({ course, user: req.user, lessonId });
    return res.json({ success: true, data: { resourceId: result.resource._id, status: result.resource.status, chunksIndexed: result.chunksIndexed, reused: result.reused } });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/ingest/document", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const course = await ai.assertCourseOwner(req.user, req.params.courseId);
    const title = typeof req.body.title === "string" ? req.body.title.trim().slice(0, 200) : "Course document";
    const text = typeof req.body.text === "string" ? req.body.text : "";
    const lessonId = typeof req.body.lessonId === "string" ? req.body.lessonId : "";
    const mimeType = typeof req.body.mimeType === "string" ? req.body.mimeType : "text/plain";
    const originalName = typeof req.body.originalName === "string" ? req.body.originalName.slice(0, 255) : "";
    const allowed = ["text/plain", "text/markdown", "text/html", "application/json"];
    if (!allowed.includes(mimeType)) {
      return errorResponse(res, 400, "INVALID_FILE_TYPE", "Only text/markdown/html/json document text is supported for AI ingestion in this phase.");
    }
    if (!text || text.trim().length < 30) return errorResponse(res, 400, "VALIDATION_ERROR", "Document text is required");
    const result = await ai.ingestCourseDocument({ course, user: req.user, title, text, lessonId, originalName, mimeType });
    return res.status(result.reused ? 200 : 201).json({ success: true, data: { resourceId: result.resource._id, status: result.resource.status, chunksIndexed: result.chunksIndexed, reused: result.reused } });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/summaries", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const { draft, reused } = await ai.generateLessonSummary({
      user: req.user,
      courseId: req.params.courseId,
      lessonId: typeof req.body.lessonId === "string" ? req.body.lessonId : "",
      idempotencyKey: requireIdempotencyKey(req),
    });
    return res.status(reused ? 200 : 201).json({ success: true, data: draft, reused });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/quiz-drafts", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const { draft, reused } = await ai.generateQuizDraft({
      user: req.user,
      courseId: req.params.courseId,
      lessonId: typeof req.body.lessonId === "string" ? req.body.lessonId : "",
      count: req.body.count,
      difficulty: req.body.difficulty,
      idempotencyKey: requireIdempotencyKey(req),
    });
    return res.status(reused ? 200 : 201).json({ success: true, data: draft, reused });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/drafts/:kind", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const kind = req.params.kind;
    if (!["outline", "assignment", "rubric"].includes(kind)) return errorResponse(res, 400, "VALIDATION_ERROR", "Unsupported draft kind");
    const { draft, reused } = await ai.generateCourseDraft({
      user: req.user,
      courseId: req.params.courseId,
      kind,
      lessonId: typeof req.body.lessonId === "string" ? req.body.lessonId : "",
      prompt: typeof req.body.prompt === "string" ? req.body.prompt : "",
      idempotencyKey: requireIdempotencyKey(req),
    });
    return res.status(reused ? 200 : 201).json({ success: true, data: draft, reused });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/flashcards", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const { draft, reused } = await ai.generateFlashcards({
      user: req.user,
      courseId: req.params.courseId,
      lessonId: typeof req.body.lessonId === "string" ? req.body.lessonId : "",
      count: req.body.count,
      idempotencyKey: requireIdempotencyKey(req),
    });
    return res.status(reused ? 200 : 201).json({ success: true, data: draft, reused });
  } catch (error) { return handleAiError(res, error); }
});

router.get("/courses/:courseId/drafts", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const drafts = await ai.listDrafts({ user: req.user, courseId: req.params.courseId });
    return res.json({ success: true, data: drafts });
  } catch (error) { return handleAiError(res, error); }
});

router.patch("/courses/:courseId/drafts/:draftId/review", validateObjectIdParam("courseId"), validateObjectIdParam("draftId"), authorize("instructor", "admin"), async (req, res) => {
  try {
    const action = req.body.action;
    const note = typeof req.body.note === "string" ? req.body.note : "";
    const draft = await ai.reviewDraft({ user: req.user, courseId: req.params.courseId, draftId: req.params.draftId, action, note });
    return res.json({ success: true, data: draft });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/chat", validateObjectIdParam("courseId"), async (req, res) => {
  try {
    const question = typeof req.body.question === "string" ? req.body.question : "";
    const lessonId = typeof req.body.lessonId === "string" ? req.body.lessonId : "";
    const mode = typeof req.body.mode === "string" ? req.body.mode : "chat";
    const result = await ai.askCourseAssistant({ user: req.user, courseId: req.params.courseId, question, lessonId, mode });
    return res.json({ success: true, data: result });
  } catch (error) { return handleAiError(res, error); }
});

router.get("/courses/:courseId/chat/history", validateObjectIdParam("courseId"), async (req, res) => {
  try {
    const messages = await ai.listChatHistory({ user: req.user, courseId: req.params.courseId, limit: req.query.limit });
    return res.json({ success: true, data: messages });
  } catch (error) { return handleAiError(res, error); }
});

router.delete("/courses/:courseId/chat/history", validateObjectIdParam("courseId"), async (req, res) => {
  try {
    const result = await ai.clearChatHistory({ user: req.user, courseId: req.params.courseId });
    return res.json({ success: true, data: result });
  } catch (error) { return handleAiError(res, error); }
});

router.post("/courses/:courseId/chat/:messageId/report", validateObjectIdParam("courseId"), validateObjectIdParam("messageId"), async (req, res) => {
  try {
    const reason = typeof req.body.reason === "string" ? req.body.reason : "";
    if (reason.trim().length < 3) return errorResponse(res, 400, "VALIDATION_ERROR", "A report reason is required");
    const result = await ai.reportChatMessage({ user: req.user, courseId: req.params.courseId, messageId: req.params.messageId, reason });
    return res.json({ success: true, data: result });
  } catch (error) { return handleAiError(res, error); }
});

router.get("/search", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const category = typeof req.query.category === "string" ? req.query.category : "";
    const limit = req.query.limit;
    const result = await ai.semanticSearchCourses({ user: req.user, q, category, limit });
    return res.json({ success: true, data: result });
  } catch (error) { return handleAiError(res, error); }
});

router.get("/recommendations", authorize("student"), async (req, res) => {
  try {
    const result = await ai.recommendCourses({ user: req.user, limit: req.query.limit });
    return res.json({ success: true, data: result });
  } catch (error) { return handleAiError(res, error); }
});

module.exports = router;
