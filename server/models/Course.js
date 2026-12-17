const mongoose = require("mongoose");

const LectureSchema = new mongoose.Schema({
  title: String,
  videoUrl: String,
  public_id: String,
  freePreview: Boolean,
});

const LessonSchema = new mongoose.Schema({
  title: { type: String, required: true },
  type: { type: String, enum: ["video", "text", "resource"], default: "video" },
  videoUrl: String,
  public_id: String,
  content: { type: String, default: "", maxlength: 50000 },
  freePreview: { type: Boolean, default: false },
  durationSeconds: { type: Number, default: 0, min: 0 },
  resources: [{ title: String, url: String, public_id: String }],
  order: { type: Number, default: 0 },
});

const ModuleSchema = new mongoose.Schema({
  title: { type: String, required: true },
  order: { type: Number, default: 0 },
  lessons: [LessonSchema],
});

const CourseSchema = new mongoose.Schema({
  instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  instructorName: String,
  date: Date,
  title: String,
  category: String,
  level: String,
  primaryLanguage: String,
  subtitle: String,
  description: String,
  image: String,
  welcomeMessage: String,
  pricing: Number,
  objectives: String,
  students: [
    {
      studentId: String,
      studentName: String,
      studentEmail: String,
      paidAmount: String,
    },
  ],
  curriculum: [LectureSchema],
  modules: [ModuleSchema],
  status: { type: String, enum: ["draft", "in_review", "changes_requested", "published", "archived"], default: "draft", index: true },
  publishedAt: Date,
  isPublised: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model("Course", CourseSchema);
