const mongoose = require("mongoose");

const AiChatMessageSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true, maxlength: 8000 },
  mode: { type: String, default: "chat" },
  sourceIds: [{ type: String }],
  citations: [{ type: mongoose.Schema.Types.Mixed }],
  status: { type: String, enum: ["ok", "refused", "error"], default: "ok" },
  provider: { type: String, default: "" },
  model: { type: String, default: "" },
}, { timestamps: true });

AiChatMessageSchema.index({ courseId: 1, userId: 1, createdAt: -1 });

module.exports = mongoose.model("AiChatMessage", AiChatMessageSchema);
