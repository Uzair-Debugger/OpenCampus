const mongoose = require("mongoose");

const QuizSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, minlength: 1, maxlength: 160 },
  instructions: { type: String, default: "", maxlength: 10000 },
  timeLimitMinutes: { type: Number, default: 30, min: 1, max: 480 },
  maxAttempts: { type: Number, default: 1, min: 1, max: 20 },
  passPercent: { type: Number, default: 0, min: 0, max: 100 },
  resultRelease: { type: String, enum: ["immediate", "after_due", "instructor"], default: "immediate" },
  resultsReleasedAt: Date,
  dueAt: Date,
  questions: [{
    type: { type: String, enum: ["multiple_choice", "true_false"], default: "multiple_choice", required: true },
    prompt: { type: String, required: true, trim: true, maxlength: 5000 },
    options: {
      type: [{ type: String, required: true, trim: true, maxlength: 1000 }],
      validate: [
        {
          validator(options) {
            return options.length >= 2 && (this.type !== "true_false" || options.length === 2);
          },
          message: "Question must have valid answer options",
        },
      ],
    },
    correctOption: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator(value) {
          return Number.isInteger(value) && value < this.options.length;
        },
        message: "Correct answer must reference one of the options",
      },
    },
    points: { type: Number, default: 1, min: 0.1, max: 10000 }
  }],
  attempts: [{
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    answers: [Number],
    score: Number,
    maxScore: Number,
    submittedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

QuizSchema.index({ courseId: 1, createdAt: -1 });
module.exports = mongoose.model("Quiz", QuizSchema);
