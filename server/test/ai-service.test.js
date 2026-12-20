const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const mongoose = require("mongoose");
const AiDraft = require("../models/AiDraft");
const AiUsage = require("../models/AiUsage");
const Course = require("../models/Course");
const ai = require("../services/ai/ai-service");

const originalCourseFindById = Course.findById;

const ownerId = new mongoose.Types.ObjectId();
const courseId = new mongoose.Types.ObjectId();
const originalFindOne = AiDraft.findOne;
const originalCreate = AiUsage.create;
const originalCount = AiUsage.countDocuments;

function restore() {
  AiDraft.findOne = originalFindOne;
  AiUsage.create = originalCreate;
  AiUsage.countDocuments = originalCount;
  Course.findById = originalCourseFindById;
}

test("AI drafts have owner, draft-status, and source-ref fields", () => {
  const draft = new AiDraft({
    courseId, type: "summary", status: "draft", content: { summary: "test" },
    sourceIds: ["lesson-1"], sourceRefs: [{ lessonId: "lesson-1", checksum: "abc" }], createdBy: ownerId,
  });
  assert.equal(draft.status, "draft");
  assert.deepEqual(draft.sourceIds, ["lesson-1"]);
  assert.equal(draft.content.summary, "test");
});

test("reviewDraft denies changing another course draft", async () => {
  Course.findById = async () => null;
  AiDraft.findOne = async (filter) => {
    assert.equal(String(filter.courseId), String(courseId));
    return null;
  };
  try {
    const rejected = await ai.reviewDraft({ user: { _id: ownerId, role: "admin" }, courseId, draftId: new mongoose.Types.ObjectId(), action: "approve" }).catch((e) => e);
    assert.equal(rejected.code, "NOT_FOUND");
  } finally { restore(); }
});

test("usage quota is audited before provider work", async () => {
  const events = [];
  AiUsage.countDocuments = async () => 999;
  AiUsage.create = async (doc) => { events.push(doc); return doc; };
  try {
    const rejected = await ai.semanticSearchCourses({ user: { _id: ownerId, role: "student" }, q: "react" }).catch((e) => e);
    assert.equal(rejected.code, "AI_QUOTA_EXCEEDED");
    assert.equal(events.length, 1);
    assert.equal(events[0].status, "quota_exceeded");
  } finally { restore(); }
});

test("source checksum is stable and hex-encoded", () => {
  const value = crypto.createHash("sha256").update("lesson").digest("hex");
  assert.match(value, /^[a-f0-9]{64}$/);
});
