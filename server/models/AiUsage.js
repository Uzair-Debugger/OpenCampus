const mongoose = require("mongoose");

const AiUsageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", index: true },
  feature: { type: String, required: true, index: true },
  provider: { type: String, default: "" },
  model: { type: String, default: "" },
  status: { type: String, enum: ["success", "error", "timeout", "quota_exceeded", "moderation", "invalid_output"], required: true },
  promptTokens: { type: Number, default: 0 },
  completionTokens: { type: Number, default: 0 },
  totalTokens: { type: Number, default: 0 },
  estimatedCostUsd: { type: Number, default: 0 },
  latencyMs: { type: Number, default: 0 },
  idempotencyKey: { type: String, default: "", index: true },
  requestMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  errorCode: { type: String, default: "" },
}, { timestamps: true });

AiUsageSchema.index({ userId: 1, feature: 1, createdAt: -1 });
AiUsageSchema.index({ courseId: 1, feature: 1, createdAt: -1 });

module.exports = mongoose.model("AiUsage", AiUsageSchema);
