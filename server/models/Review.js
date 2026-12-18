const mongoose = require("mongoose");

const ReviewSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 2000, default: "" },
  status: { type: String, enum: ["visible", "reported", "hidden", "rejected"], default: "visible", index: true },
  reportReason: { type: String, trim: true, maxlength: 500, default: "" },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reportedAt: Date,
  moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  moderatedAt: Date,
  moderationNote: { type: String, trim: true, maxlength: 500, default: "" },
}, { timestamps: true });

ReviewSchema.index({ courseId: 1, studentId: 1 }, { unique: true });
module.exports = mongoose.model("Review", ReviewSchema);
