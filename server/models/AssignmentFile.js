const mongoose = require("mongoose");

const AssignmentFileSchema = new mongoose.Schema({
  assignmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Assignment", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  role: { type: String, enum: ["instructor_resource", "student_submission"], required: true },
  publicId: { type: String, required: true, unique: true },
  format: { type: String, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true },
  bytes: { type: Number, required: true, min: 1 },
}, { timestamps: true });

module.exports = mongoose.model("AssignmentFile", AssignmentFileSchema);
