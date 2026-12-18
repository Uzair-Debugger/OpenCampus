const mongoose = require("mongoose");

const AuditEventSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  actorRole: { type: String, enum: ["student", "instructor", "admin"], required: true },
  action: { type: String, required: true, trim: true, index: true },
  targetType: { type: String, required: true, trim: true, index: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  summary: { type: String, required: true, trim: true, maxlength: 500 },
  reason: { type: String, trim: true, maxlength: 2000, default: "" },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

AuditEventSchema.index({ createdAt: -1 });
module.exports = mongoose.model("AuditEvent", AuditEventSchema);
