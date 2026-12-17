const mongoose = require("mongoose");

const QuizAttemptSchema = new mongoose.Schema({
  quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  attemptNumber: { type: Number, required: true, min: 1 },
  answers: [{ type: Number, min: 0 }],
  score: { type: Number, min: 0 },
  maxScore: { type: Number, min: 0 },
  startedAt: { type: Date, default: Date.now },
  expiresAt: Date,
  submittedAt: Date,
  status: { type: String, enum: ["in_progress", "submitted", "expired"], default: "in_progress" },
}, { timestamps: true });

QuizAttemptSchema.index({ quizId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });
QuizAttemptSchema.index({ quizId: 1, studentId: 1, submittedAt: -1 });

module.exports = mongoose.model("QuizAttempt", QuizAttemptSchema);
