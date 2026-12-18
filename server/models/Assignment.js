const mongoose = require("mongoose");

const AssignmentSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, minlength: 1, maxlength: 160 },
  instructions: { type: String, default: "", maxlength: 20000 },
  dueAt: Date,
  maxScore: { type: Number, default: 100, min: 1, max: 100000 },
  allowLate: { type: Boolean, default: false },
  allowResubmissions: { type: Boolean, default: false },
  maxAttempts: { type: Number, default: 1, min: 1, max: 20 },
  submissions: [{
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, default: "" },
    fileUrl: String,
    submittedAt: { type: Date, default: Date.now },
    score: Number,
    feedback: String,
    gradedAt: Date
  }]
}, { timestamps: true });

AssignmentSchema.index({ courseId: 1, dueAt: 1 });
module.exports = mongoose.model("Assignment", AssignmentSchema);
