const mongoose = require("mongoose");

const CourseDiscussionMessageSchema = new mongoose.Schema({
  threadId: { type: mongoose.Schema.Types.ObjectId, ref: "CourseDiscussionThread", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  body: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
  status: { type: String, enum: ["visible", "reported", "hidden", "rejected"], default: "visible", index: true },
  reportReason: { type: String, trim: true, maxlength: 500, default: "" },
  moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  moderatedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model("CourseDiscussionMessage", CourseDiscussionMessageSchema);
