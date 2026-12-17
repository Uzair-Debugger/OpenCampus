const mongoose = require("mongoose");

const LessonProgressSchema = new mongoose.Schema({
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lessonId: { type: String, required: true },
  positionSeconds: { type: Number, default: 0, min: 0 },
  durationSeconds: { type: Number, default: 0, min: 0 },
  viewed: { type: Boolean, default: false },
  completed: { type: Boolean, default: false },
  completedAt: Date,
  dateViewed: Date,
}, { timestamps: true });

LessonProgressSchema.index({ enrollmentId: 1, lessonId: 1 }, { unique: true });
LessonProgressSchema.index({ userId: 1, courseId: 1 });

module.exports = mongoose.model("LessonProgress", LessonProgressSchema);
