const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  type: { type: String, enum: ["info", "success", "warning", "error"], default: "info" },
  readAt: Date,
  link: { type: String, trim: true, maxlength: 500, default: "" },
  sourceType: { type: String, trim: true, maxlength: 80, default: "" },
  sourceId: { type: mongoose.Schema.Types.ObjectId },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
module.exports = mongoose.model("Notification", NotificationSchema);
