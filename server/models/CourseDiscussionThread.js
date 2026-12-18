const mongoose = require("mongoose");

const CourseDiscussionThreadSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
  body: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
  status: { type: String, enum: ["open", "answered", "closed", "reported", "hidden"], default: "open", index: true },
  isPinned: { type: Boolean, default: false },
  reportReason: { type: String, trim: true, maxlength: 500, default: "" },
  moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  moderatedAt: Date,
  lastActivityAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true });

CourseDiscussionThreadSchema.index({ courseId: 1, lastActivityAt: -1 });
module.exports = mongoose.model("CourseDiscussionThread", CourseDiscussionThreadSchema);
