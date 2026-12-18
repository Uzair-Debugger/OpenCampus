const mongoose = require("mongoose");

const SubmissionSchema = new mongoose.Schema({
  assignmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Assignment", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  attemptNumber: { type: Number, required: true, min: 1 },
  content: { type: String, default: "", maxlength: 50000 },
  fileId: { type: mongoose.Schema.Types.ObjectId, ref: "AssignmentFile" },
  legacyFileUrl: { type: String, default: "" },
  isLate: { type: Boolean, default: false },
  status: { type: String, enum: ["submitted", "graded"], default: "submitted" },
  submittedAt: { type: Date, default: Date.now },
  score: { type: Number, min: 0 },
  feedback: { type: String, default: "", maxlength: 10000 },
  gradedAt: Date,
}, { timestamps: true });

SubmissionSchema.index({ assignmentId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });
SubmissionSchema.index({ assignmentId: 1, studentId: 1, submittedAt: -1 });

module.exports = mongoose.model("Submission", SubmissionSchema);
