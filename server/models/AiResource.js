const mongoose = require("mongoose");

const AiResourceSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lessonId: { type: String, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true },
  sourceType: { type: String, enum: ["lesson_text", "lesson_video_transcript", "document_text", "document_upload"], required: true },
  sourceRef: { type: String, default: "" },
  mimeType: { type: String, default: "" },
  originalName: { type: String, default: "" },
  checksum: { type: String, default: "", index: true },
  text: { type: String, default: "" },
  textLength: { type: Number, default: 0 },
  status: { type: String, enum: ["pending", "indexed", "failed", "inactive"], default: "pending", index: true },
  isPublishedVisible: { type: Boolean, default: true, index: true },
  errorMessage: { type: String, default: "" },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

AiResourceSchema.index({ courseId: 1, lessonId: 1, status: 1 });

module.exports = mongoose.model("AiResource", AiResourceSchema);
