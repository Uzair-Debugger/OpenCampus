const mongoose = require("mongoose");

const QuizSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true },
  timeLimitMinutes: { type: Number, default: 30 },
  questions: [{
    prompt: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctOption: { type: Number, required: true, min: 0 },
    points: { type: Number, default: 1, min: 0 }
  }],
  attempts: [{
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    answers: [Number],
    score: Number,
    maxScore: Number,
    submittedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

module.exports = mongoose.model("Quiz", QuizSchema);
