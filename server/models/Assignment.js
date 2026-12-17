const mongoose = require("mongoose");

const AssignmentSchema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true },
  instructions: { type: String, default: "" },
  dueAt: Date,
  maxScore: { type: Number, default: 100, min: 1 },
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
