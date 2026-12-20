const mongoose = require("mongoose");

const AiDraftSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lessonId: { type: String, default: "" },
  resourceId: { type: mongoose.Schema.Types.ObjectId, ref: "AiResource", default: undefined },
  type: { type: String, enum: ["summary", "quiz", "outline", "assignment", "rubric", "flashcards"], required: true, index: true },
  status: { type: String, enum: ["draft", "approved", "rejected"], default: "draft", index: true },
  title: { type: String, default: "" },
  content: { type: mongoose.Schema.Types.Mixed, required: true },
  sourceIds: [{ type: String }],
  sourceRefs: [{ type: mongoose.Schema.Types.Mixed }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: Date,
  reviewNote: { type: String, default: "", maxlength: 2000 },
  provider: { type: String, default: "" },
  model: { type: String, default: "" },
  promptVersion: { type: String, default: "v1" },
  inputChecksum: { type: String, default: "" },
  idempotencyKey: { type: String, default: "" },
}, { timestamps: true });

AiDraftSchema.index({ courseId: 1, type: 1, createdAt: -1 });
AiDraftSchema.index({ createdBy: 1, idempotencyKey: 1, type: 1 });

module.exports = mongoose.model("AiDraft", AiDraftSchema);
