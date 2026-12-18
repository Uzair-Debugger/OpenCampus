const express = require("express");
const multer = require("multer");
const fs = require("fs");
const os = require("os");
const path = require("path");
const mongoose = require("mongoose");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const Course = require("../models/Course");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const AssignmentFile = require("../models/AssignmentFile");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const Enrollment = require("../models/Enrollment");
const Review = require("../models/Review");
const Notification = require("../models/Notification");
const CourseProgress = require("../models/CourseProgress");
const CourseDiscussionThread = require("../models/CourseDiscussionThread");
const CourseDiscussionMessage = require("../models/CourseDiscussionMessage");
const StudentCourses = require("../models/StudentCourses");
const { validateObjectIdParam } = require("../middleware/validation");
const { errorResponse } = require("../middleware/http-middleware");
const {
  uploadPrivateAssignmentFile,
  createPrivateAssignmentDownloadUrl,
  deletePrivateAssignmentFile,
} = require("../helpers/cloudinary");
const {
  validateAssignmentInput,
  validateQuizInput,
  scoreQuiz,
  canReleaseResult,
  sanitizeQuizForStudent,
  isAllowedAssignmentFile,
} = require("../services/assessment-service");
const { createNotification, notifyUsers } = require("../services/notification-service");
const router = express.Router();

router.use(authenticate);

const ensureEnrolled = async (userId, courseId) =>
  Enrollment.exists({ userId, courseId, status: { $in: ["active", "completed"] } });
const isCourseOwner = (user, course) =>
  user.role === "admin" || String(course.instructorId) === String(user._id);
const assignmentFileUpload = multer({
  dest: path.join(os.tmpdir(), "lms-assignment-uploads"),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!isAllowedAssignmentFile(file.originalname, file.mimetype)) {
      const error = new Error("Unsupported assignment file type");
      error.status = 400;
      error.code = "INVALID_FILE_TYPE";
      return callback(error);
    }
    callback(null, true);
  },
});
const safeFileName = (name) =>
  path.basename(String(name || "submission"))
    .replace(/[^\w.-]+/g, "_")
    .slice(0, 180) || "submission";

router.post("/courses/:courseId/reviews", validateObjectIdParam("courseId"), authorize("student"), async (req, res, next) => {
  try {
    const enrollment = await Enrollment.findOne({ userId: req.user._id, courseId: req.params.courseId, status: { $in: ["active", "completed"] } });
    if (!enrollment) {
      return res.status(403).json({ success: false, code: "ENROLLMENT_REQUIRED", message: "Enroll before reviewing this course" });
    }
    const rating = Number(req.body.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Rating must be between 1 and 5" });
    }
    const comment = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    if (comment.length > 2000) return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Comment is too long" });

    const existing = await Review.findOne({ courseId: req.params.courseId, studentId: req.user._id });
    if (existing) {
      if (existing.status === "rejected") {
        return res.status(403).json({ success: false, code: "REVIEW_REJECTED", message: "This review cannot be edited" });
      }
      existing.rating = rating;
      existing.comment = comment;
      await existing.save();
      return res.json({ success: true, data: existing });
    }

    const review = await Review.create({ courseId: req.params.courseId, studentId: req.user._id, rating, comment, status: "visible" });
    res.status(201).json({ success: true, data: review });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ success: false, code: "REVIEW_EXISTS", message: "You have already reviewed this course" });
    next(error);
  }
});

router.post("/courses/:courseId/reviews/:reviewId/report", validateObjectIdParam("courseId"), validateObjectIdParam("reviewId"), async (req, res, next) => {
  try {
    if (!await ensureEnrolled(req.user._id, req.params.courseId) && req.user.role !== "admin") {
      return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Course access required" });
    }
    const review = await Review.findOne({ _id: req.params.reviewId, courseId: req.params.courseId });
    if (!review) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Review not found" });
    if (String(review.studentId) === String(req.user._id)) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "You cannot report your own review" });
    }
    const reason = String(req.body.reason || "").trim();
    if (reason.length < 3 || reason.length > 500) return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "A report reason is required" });
    review.status = "reported";
    review.reportReason = reason;
    review.reportedBy = req.user._id;
    review.reportedAt = new Date();
    await review.save();
    res.json({ success: true, data: { _id: review._id, status: review.status } });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/reviews", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const courseObjectId = new mongoose.Types.ObjectId(req.params.courseId);
    const [reviews, summary] = await Promise.all([
      Review.find({ courseId: req.params.courseId, status: "visible" })
        .select("courseId studentId rating comment status createdAt updatedAt")
        .populate("studentId", "userName").sort({ createdAt: -1 }),
      Review.aggregate([
        { $match: { courseId: courseObjectId, status: "visible" } },
        { $group: { _id: "$courseId", average: { $avg: "$rating" }, count: { $sum: 1 } } }
      ])
    ]);
    res.json({ success: true, data: { reviews, summary: summary[0] ? { average: summary[0].average, count: summary[0].count } : { average: 0, count: 0 } } });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/assignments", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    const isOwner = isCourseOwner(req.user, course);
    if (!isOwner && !(await ensureEnrolled(req.user._id, req.params.courseId))) {
      return res.status(403).json({ success: false, message: "Course access required" });
    }
    const assignments = await Assignment.find({ courseId: req.params.courseId }).sort({ dueAt: 1, _id: 1 }).lean();
    const data = await Promise.all(assignments.map(async (assignment) => {
      const [resources, submissions] = await Promise.all([
        AssignmentFile.find({ assignmentId: assignment._id, role: "instructor_resource" })
          .select("_id originalName mimeType bytes").lean(),
        Submission.find({ assignmentId: assignment._id, studentId: req.user._id })
          .sort({ attemptNumber: -1 }).select("-__v").lean(),
      ]);
      const visibleSubmissions = isOwner
        ? await Submission.find({ assignmentId: assignment._id }).sort({ submittedAt: -1 })
          .populate("studentId", "userName userEmail").select("-__v").lean()
        : submissions;
      return {
        ...assignment,
        resources,
        mySubmissions: isOwner ? undefined : submissions,
        submissions: isOwner ? visibleSubmissions : undefined,
      };
    }));
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post("/courses/:courseId/assignments", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    if (!isCourseOwner(req.user, course)) {
      return res.status(403).json({ success: false, message: "Not authorized to manage this course" });
    }
    const details = validateAssignmentInput(req.body);
    if (details.length) return errorResponse(res, 400, "VALIDATION_ERROR", "Assignment details are invalid", details);
    const assignment = await Assignment.create({
      courseId: req.params.courseId,
      instructorId: course.instructorId,
      title: req.body.title,
      instructions: req.body.instructions || "",
      dueAt: req.body.dueAt || undefined,
      maxScore: req.body.maxScore === undefined ? 100 : Number(req.body.maxScore),
      allowLate: req.body.allowLate === true,
      allowResubmissions: req.body.allowResubmissions === true,
      maxAttempts: req.body.allowResubmissions === true ? Number(req.body.maxAttempts || 2) : 1,
    });
    try {
      const enrolled = await Enrollment.find({ courseId: req.params.courseId, status: { $in: ["active", "completed"] } }).select("userId");
      await notifyUsers(enrolled.map((e) => e.userId), {
        title: "New assignment posted",
        message: `A new assignment was posted: ${assignment.title}.`,
        type: "info",
        link: `/course/${req.params.courseId}/assessments`,
        sourceType: "assignment",
        sourceId: assignment._id,
        metadata: { courseId: String(req.params.courseId) },
        email: { subject: "New assignment posted", text: `A new assignment was posted: ${assignment.title}.` },
      });
    } catch (notifyError) {
      console.error(JSON.stringify({ level: "error", event: "assignment_notification_failed", message: notifyError.message }));
    }
    res.status(201).json({ success: true, data: assignment });
  } catch (error) { next(error); }
});

router.put("/assignments/:id", validateObjectIdParam("id"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    const course = await Course.findById(assignment.courseId).select("instructorId");
    if (!course || !isCourseOwner(req.user, course)) return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Not authorized to edit this assignment" });
    const details = validateAssignmentInput({ ...assignment.toObject(), ...req.body });
    if (details.length) return errorResponse(res, 400, "VALIDATION_ERROR", "Assignment details are invalid", details);
    if (req.body.title !== undefined) assignment.title = req.body.title.trim();
    if (req.body.instructions !== undefined) assignment.instructions = req.body.instructions;
    if (req.body.dueAt !== undefined) assignment.dueAt = req.body.dueAt || undefined;
    if (req.body.maxScore !== undefined) assignment.maxScore = Number(req.body.maxScore);
    if (req.body.allowLate !== undefined) assignment.allowLate = req.body.allowLate === true;
    if (req.body.allowResubmissions !== undefined) assignment.allowResubmissions = req.body.allowResubmissions === true;
    if (req.body.maxAttempts !== undefined) assignment.maxAttempts = assignment.allowResubmissions ? Number(req.body.maxAttempts) : 1;
    if (req.body.maxScore !== undefined && await Submission.exists({
      assignmentId: assignment._id,
      score: { $gt: Number(req.body.maxScore) },
    })) {
      return res.status(409).json({ success: false, code: "SCORE_BELOW_EXISTING_GRADE", message: "Maximum score cannot be reduced below an existing grade" });
    }
    await assignment.save();
    res.json({ success: true, data: assignment });
  } catch (error) { next(error); }
});

router.get("/assignments/:id/submissions", validateObjectIdParam("id"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    const course = await Course.findById(assignment.courseId).select("instructorId");
    if (!course || !isCourseOwner(req.user, course)) return res.status(403).json({ success: false, message: "Not authorized to view submissions" });
    const submissions = await Submission.find({ assignmentId: assignment._id })
      .sort({ submittedAt: -1 }).populate("studentId", "userName userEmail").lean();
    res.json({ success: true, data: submissions });
  } catch (error) { next(error); }
});

router.post("/assignments/:id/files", validateObjectIdParam("id"), assignmentFileUpload.single("file"), async (req, res, next) => {
  let uploadedPublicId;
  try {
    if (!req.file) return errorResponse(res, 400, "VALIDATION_ERROR", "A file is required");
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Assignment not found" });
    const course = await Course.findById(assignment.courseId).select("instructorId");
    const owner = course && isCourseOwner(req.user, course);
    const student = req.user.role === "student" && await ensureEnrolled(req.user._id, assignment.courseId);
    if (!owner && !student) return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Course access required" });
    if (student && assignment.dueAt && new Date() > assignment.dueAt && !assignment.allowLate) {
      return res.status(409).json({ success: false, code: "DEADLINE_PASSED", message: "Late submissions are not accepted" });
    }
    if (student) {
      const attempts = await Submission.countDocuments({ assignmentId: assignment._id, studentId: req.user._id });
      if (attempts >= (assignment.allowResubmissions ? assignment.maxAttempts : 1)) {
        return res.status(409).json({ success: false, code: "ATTEMPT_LIMIT_REACHED", message: "No submission attempts remain" });
      }
    }
    const role = owner ? "instructor_resource" : "student_submission";
    const extension = path.extname(safeFileName(req.file.originalname)).slice(1).toLowerCase();
    if (!extension) return errorResponse(res, 400, "INVALID_FILE_TYPE", "File extension is required");
    const publicId = `lms/assignments/${assignment._id}/${req.user._id}/${new mongoose.Types.ObjectId()}`;
    const providerFile = await uploadPrivateAssignmentFile(req.file.path, publicId);
    uploadedPublicId = providerFile.public_id;
    const file = await AssignmentFile.create({
      assignmentId: assignment._id,
      courseId: assignment.courseId,
      uploaderId: req.user._id,
      role,
      publicId: providerFile.public_id,
      format: providerFile.format || extension,
      originalName: safeFileName(req.file.originalname),
      mimeType: req.file.mimetype,
      bytes: providerFile.bytes || req.file.size,
    });
    const safeFile = file.toObject();
    delete safeFile.publicId;
    res.status(201).json({ success: true, data: safeFile });
  } catch (error) {
    if (uploadedPublicId) {
      try {
        await deletePrivateAssignmentFile(uploadedPublicId);
      } catch (cleanupError) {
        console.error("Could not remove orphaned assignment file", cleanupError.message);
      }
    }
    next(error);
  } finally {
    if (req.file?.path) fs.promises.unlink(req.file.path).catch((error) => {
      if (error.code !== "ENOENT") console.error("Could not remove temporary assignment upload", error.message);
    });
  }
});

router.get("/assignments/:id/files/:fileId/url", validateObjectIdParam("id"), validateObjectIdParam("fileId"), async (req, res, next) => {
  try {
    const [assignment, file] = await Promise.all([
      Assignment.findById(req.params.id),
      AssignmentFile.findOne({ _id: req.params.fileId, assignmentId: req.params.id }),
    ]);
    if (!assignment || !file) return res.status(404).json({ success: false, message: "Assignment file not found" });
    const course = await Course.findById(assignment.courseId).select("instructorId");
    const owner = course && isCourseOwner(req.user, course);
    const enrolled = await ensureEnrolled(req.user._id, assignment.courseId);
    const hasSubmissionAccess = file.role !== "student_submission" ||
      String(file.uploaderId) === String(req.user._id) ||
      (owner && await Submission.exists({ assignmentId: assignment._id, fileId: file._id }));
    if ((!owner && !enrolled) || !hasSubmissionAccess) return res.status(403).json({ success: false, message: "Not authorized to access this file" });
    const expiresAt = Math.floor(Date.now() / 1000) + 300;
    res.json({ success: true, data: { url: createPrivateAssignmentDownloadUrl(file.publicId, file.format, expiresAt), expiresAt } });
  } catch (error) { next(error); }
});

router.post("/assignments/:id/submissions", validateObjectIdParam("id"), authorize("student"), async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    if (!(await ensureEnrolled(req.user._id, assignment.courseId))) return res.status(403).json({ success: false, message: "Enroll before submitting" });
    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (content.length > 50000) return errorResponse(res, 400, "VALIDATION_ERROR", "Submission text exceeds 50,000 characters");
    let fileId;
    if (req.body.fileId) {
      if (!mongoose.isValidObjectId(req.body.fileId)) return errorResponse(res, 400, "INVALID_ID", "Invalid fileId");
      const file = await AssignmentFile.findOne({
        _id: req.body.fileId, assignmentId: assignment._id, uploaderId: req.user._id, role: "student_submission",
      });
      if (!file) return res.status(403).json({ success: false, message: "Submission file is not owned by this student" });
      fileId = file._id;
    }
    if (!content && !fileId) return errorResponse(res, 400, "VALIDATION_ERROR", "Provide text or upload a file");
    if (assignment.dueAt && new Date() > assignment.dueAt && !assignment.allowLate) {
      return res.status(409).json({ success: false, code: "DEADLINE_PASSED", message: "Late submissions are not accepted" });
    }
    const attemptCount = await Submission.countDocuments({ assignmentId: assignment._id, studentId: req.user._id });
    const maxAttempts = assignment.allowResubmissions ? assignment.maxAttempts : 1;
    if (attemptCount >= maxAttempts) return res.status(409).json({ success: false, code: "ATTEMPT_LIMIT_REACHED", message: "No submission attempts remain" });
    const submission = await Submission.create({
      assignmentId: assignment._id,
      courseId: assignment.courseId,
      studentId: req.user._id,
      attemptNumber: attemptCount + 1,
      content,
      fileId,
      isLate: Boolean(assignment.dueAt && new Date() > assignment.dueAt),
    });
    res.status(201).json({ success: true, data: submission });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, code: "ATTEMPT_CONFLICT", message: "Submission attempt already exists; reload and try again" });
    next(error);
  }
});

router.patch("/submissions/:submissionId/grade", validateObjectIdParam("submissionId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.submissionId);
    if (!submission) return res.status(404).json({ success: false, message: "Submission not found" });
    const [assignment, course] = await Promise.all([
      Assignment.findById(submission.assignmentId),
      Course.findById(submission.courseId).select("instructorId"),
    ]);
    if (!assignment || !course || !isCourseOwner(req.user, course)) return res.status(403).json({ success: false, message: "Not authorized to grade this course" });
    const score = Number(req.body.score);
    if (!Number.isFinite(score) || score < 0 || score > assignment.maxScore) {
      return errorResponse(res, 400, "VALIDATION_ERROR", `Score must be between 0 and ${assignment.maxScore}`, [{ field: "score", message: "Score is outside the allowed range" }]);
    }
    if (req.body.feedback !== undefined && (typeof req.body.feedback !== "string" || req.body.feedback.length > 10000)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Feedback must be 10,000 characters or fewer");
    }
    submission.score = score;
    submission.feedback = (req.body.feedback || "").trim();
    submission.gradedAt = new Date();
    submission.status = "graded";
    await submission.save();
    await createNotification({
      userId: submission.studentId,
      title: "Assignment graded",
      message: `${assignment.title}: ${submission.score}/${assignment.maxScore}`,
      type: "success",
      link: `/course/${assignment.courseId}/assessments`,
      sourceType: "submission",
      sourceId: submission._id,
      metadata: { assignmentId: String(assignment._id), courseId: String(assignment.courseId) },
      email: { subject: "Assignment graded", text: `${assignment.title}: ${submission.score}/${assignment.maxScore}.` },
    });
    res.json({ success: true, data: submission });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/quizzes", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    const owner = isCourseOwner(req.user, course);
    if (!owner && !(await ensureEnrolled(req.user._id, course._id))) return res.status(403).json({ success: false, message: "Course access required" });
    const quizzes = await Quiz.find({ courseId: course._id }).sort({ createdAt: -1 }).lean();
    const data = await Promise.all(quizzes.map(async (quiz) => {
      if (owner) return quiz;
      const attempts = await QuizAttempt.find({ quizId: quiz._id, studentId: req.user._id })
        .sort({ attemptNumber: -1 }).select("attemptNumber score maxScore startedAt submittedAt status").lean();
      const safeQuiz = sanitizeQuizForStudent(quiz);
      return {
        ...safeQuiz,
        myAttempts: attempts.map(({ attemptNumber, score, maxScore, startedAt, submittedAt, status }) => ({
          attemptNumber, score: canReleaseResult(quiz) ? score : undefined, maxScore: canReleaseResult(quiz) ? maxScore : undefined, startedAt, submittedAt, status,
        })),
      };
    }));
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post("/courses/:courseId/quizzes", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    if (!isCourseOwner(req.user, course)) {
      return res.status(403).json({ success: false, message: "Not authorized to manage this course" });
    }
    const details = validateQuizInput(req.body);
    if (details.length) return errorResponse(res, 400, "VALIDATION_ERROR", "Quiz details are invalid", details);
    const quiz = await Quiz.create({
      courseId: req.params.courseId,
      instructorId: course.instructorId,
      title: req.body.title.trim(),
      instructions: req.body.instructions || "",
      timeLimitMinutes: Number(req.body.timeLimitMinutes || 30),
      maxAttempts: Number(req.body.maxAttempts || 1),
      passPercent: Number(req.body.passPercent || 0),
      resultRelease: req.body.resultRelease || "immediate",
      dueAt: req.body.dueAt || undefined,
      questions: req.body.questions,
    });
    res.status(201).json({ success: true, data: quiz });
  } catch (error) { next(error); }
});

router.put("/quizzes/:id", validateObjectIdParam("id"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    const course = await Course.findById(quiz.courseId).select("instructorId");
    if (!course || !isCourseOwner(req.user, course)) return res.status(403).json({ success: false, message: "Not authorized to edit this quiz" });
    if (await QuizAttempt.exists({ quizId: quiz._id })) return res.status(409).json({ success: false, code: "QUIZ_HAS_ATTEMPTS", message: "A quiz with attempts cannot be edited" });
    const details = validateQuizInput({ ...quiz.toObject(), ...req.body });
    if (details.length) return errorResponse(res, 400, "VALIDATION_ERROR", "Quiz details are invalid", details);
    for (const field of ["title", "instructions", "timeLimitMinutes", "maxAttempts", "passPercent", "resultRelease", "questions", "dueAt"]) {
      if (req.body[field] !== undefined) quiz[field] = req.body[field];
    }
    await quiz.save();
    res.json({ success: true, data: quiz });
  } catch (error) { next(error); }
});

router.get("/quizzes/:id/attempts", validateObjectIdParam("id"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    const course = await Course.findById(quiz.courseId).select("instructorId");
    if (!course || !isCourseOwner(req.user, course)) return res.status(403).json({ success: false, message: "Not authorized to review attempts" });
    const attempts = await QuizAttempt.find({ quizId: quiz._id })
      .sort({ submittedAt: -1 }).populate("studentId", "userName userEmail").lean();
    res.json({ success: true, data: attempts });
  } catch (error) { next(error); }
});

router.patch("/quizzes/:id/release-results", validateObjectIdParam("id"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    const course = await Course.findById(quiz.courseId).select("instructorId");
    if (!course || !isCourseOwner(req.user, course)) return res.status(403).json({ success: false, message: "Not authorized to release quiz results" });
    if (quiz.resultRelease !== "instructor") return res.status(409).json({ success: false, code: "RESULT_RELEASE_POLICY_MISMATCH", message: "This quiz does not use instructor-controlled result release" });
    quiz.resultsReleasedAt = new Date();
    await quiz.save();
    res.json({ success: true, data: { resultsReleasedAt: quiz.resultsReleasedAt } });
  } catch (error) { next(error); }
});

router.post("/quizzes/:id/start", validateObjectIdParam("id"), authorize("student"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    if (!(await ensureEnrolled(req.user._id, quiz.courseId))) return res.status(403).json({ success: false, message: "Enroll before taking this quiz" });
    const now = new Date();
    if (quiz.dueAt && now > quiz.dueAt) return res.status(409).json({ success: false, code: "QUIZ_CLOSED", message: "This quiz is closed" });
    const active = await QuizAttempt.findOne({ quizId: quiz._id, studentId: req.user._id, status: "in_progress" }).sort({ attemptNumber: -1 });
    if (active && active.expiresAt > now) return res.json({ success: true, data: { attemptId: active._id, attemptNumber: active.attemptNumber, startedAt: active.startedAt, expiresAt: active.expiresAt } });
    if (active) {
      active.status = "expired";
      await active.save();
    }
    const attemptCount = await QuizAttempt.countDocuments({ quizId: quiz._id, studentId: req.user._id });
    if (attemptCount >= quiz.maxAttempts) return res.status(409).json({ success: false, code: "ATTEMPT_LIMIT_REACHED", message: "No quiz attempts remain" });
    const startedAt = now;
    const timeLimitExpiry = new Date(now.getTime() + quiz.timeLimitMinutes * 60 * 1000);
    const expiresAt = quiz.dueAt && quiz.dueAt < timeLimitExpiry ? quiz.dueAt : timeLimitExpiry;
    const attempt = await QuizAttempt.create({
      quizId: quiz._id,
      courseId: quiz.courseId,
      studentId: req.user._id,
      attemptNumber: attemptCount + 1,
      startedAt,
      expiresAt,
    });
    res.status(201).json({ success: true, data: { attemptId: attempt._id, attemptNumber: attempt.attemptNumber, startedAt, expiresAt } });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, code: "ATTEMPT_CONFLICT", message: "Attempt creation conflicted; reload and try again" });
    next(error);
  }
});

router.post("/quizzes/:id/attempt", validateObjectIdParam("id"), authorize("student"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    if (!(await ensureEnrolled(req.user._id, quiz.courseId))) return res.status(403).json({ success: false, message: "Enroll before taking this quiz" });
    if (!mongoose.isValidObjectId(req.body.attemptId)) return errorResponse(res, 400, "INVALID_ID", "Valid attemptId is required");
    const attempt = await QuizAttempt.findOne({ _id: req.body.attemptId, quizId: quiz._id, studentId: req.user._id });
    if (!attempt) return res.status(404).json({ success: false, message: "Quiz attempt not found" });
    if (attempt.status !== "in_progress") return res.status(409).json({ success: false, code: "ATTEMPT_CLOSED", message: "This attempt is already closed" });
    if (new Date() > attempt.expiresAt) {
      attempt.status = "expired";
      await attempt.save();
      return res.status(409).json({ success: false, code: "TIME_LIMIT_EXCEEDED", message: "The quiz time limit has expired" });
    }
    const result = scoreQuiz(quiz.questions, req.body.answers);
    attempt.answers = req.body.answers;
    attempt.score = result.score;
    attempt.maxScore = result.maxScore;
    attempt.submittedAt = new Date();
    attempt.status = "submitted";
    await attempt.save();
    const release = canReleaseResult(quiz);
    res.status(201).json({
      success: true,
      data: {
        attemptId: attempt._id,
        attemptNumber: attempt.attemptNumber,
        submittedAt: attempt.submittedAt,
        score: release ? result.score : undefined,
        maxScore: release ? result.maxScore : undefined,
        passed: release && quiz.passPercent > 0 ? (result.score / result.maxScore) * 100 >= quiz.passPercent : undefined,
        resultReleased: release,
      },
    });
  } catch (error) { next(error); }
});

router.get("/notifications", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const filter = { userId: req.user._id };
    if (req.query.unread === "true") filter.readAt = { $exists: false };
    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId: req.user._id, readAt: { $exists: false } }),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit), unreadCount } });
  } catch (error) { next(error); }
});

router.get("/notifications/unread-count", async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({ userId: req.user._id, readAt: { $exists: false } });
    res.json({ success: true, data: { unreadCount } });
  } catch (error) { next(error); }
});

router.patch("/notifications/:id/read", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Notification not found" });
    res.json({ success: true, data: notification });
  } catch (error) { next(error); }
});

router.post("/notifications/read-all", async (req, res, next) => {
  try {
    const result = await Notification.updateMany({ userId: req.user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } });
    res.json({ success: true, data: { updated: result.modifiedCount || 0 } });
  } catch (error) { next(error); }
});

router.get("/analytics/student", authorize("student"), async (req, res, next) => {
  try {
    const [enrollments, progress] = await Promise.all([
      StudentCourses.findOne({ userId: req.user._id }),
      CourseProgress.find({ userId: req.user._id })
    ]);
    res.json({ success: true, data: {
      enrolled: enrollments?.courses?.length || 0,
      completed: progress.filter((item) => item.completed).length,
      inProgress: progress.filter((item) => !item.completed).length
    } });
  } catch (error) { next(error); }
});

router.get("/analytics/instructor", authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const courses = await Course.find({ instructorId: req.user._id }).select("title pricing students");
    res.json({ success: true, data: {
      courseCount: courses.length,
      studentCount: courses.reduce((sum, course) => sum + course.students.length, 0),
      revenue: courses.reduce((sum, course) => sum + course.students.length * course.pricing, 0)
    } });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/analytics", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("title instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    if (!isCourseOwner(req.user, course)) return res.status(403).json({ success: false, message: "Not authorized to view course analytics" });
    const [enrollments, submissions, attempts] = await Promise.all([
      Enrollment.find({ courseId: course._id, status: { $in: ["active", "completed"] } })
        .sort({ createdAt: -1 }).populate("userId", "userName userEmail").lean(),
      Submission.countDocuments({ courseId: course._id }),
      QuizAttempt.countDocuments({ courseId: course._id }),
    ]);
    res.json({
      success: true,
      data: {
        course: { _id: course._id, title: course.title },
        enrollmentCount: enrollments.length,
        submissionCount: submissions,
        quizAttemptCount: attempts,
        students: enrollments.map(({ userId, status, source, createdAt }) => ({
          student: userId,
          status,
          source,
          enrolledAt: createdAt,
        })),
      },
    });
  } catch (error) { next(error); }
});


async function canAccessCourseDiscussion(user, courseId) {
  const course = await Course.findById(courseId).select("instructorId title");
  if (!course) return { ok: false, status: 404, code: "NOT_FOUND", message: "Course not found" };
  const owner = isCourseOwner(user, course);
  const enrolled = await ensureEnrolled(user._id, courseId);
  if (!owner && !enrolled) return { ok: false, status: 403, code: "FORBIDDEN", message: "Course access required" };
  return { ok: true, course, owner, enrolled: Boolean(enrolled) };
}

router.get("/courses/:courseId/discussions", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const access = await canAccessCourseDiscussion(req.user, req.params.courseId);
    if (!access.ok) return errorResponse(res, access.status, access.code, access.message);
    const threads = await CourseDiscussionThread.find({ courseId: req.params.courseId, status: { $ne: "hidden" } })
      .sort({ isPinned: -1, lastActivityAt: -1 })
      .limit(100)
      .populate("authorId", "userName role")
      .lean();
    res.json({ success: true, data: threads });
  } catch (error) { next(error); }
});

router.post("/courses/:courseId/discussions", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const access = await canAccessCourseDiscussion(req.user, req.params.courseId);
    if (!access.ok) return errorResponse(res, access.status, access.code, access.message);
    const title = String(req.body.title || "").trim();
    const body = String(req.body.body || "").trim();
    if (title.length < 3 || title.length > 160) return errorResponse(res, 400, "VALIDATION_ERROR", "Thread title must be 3-160 characters");
    if (!body || body.length > 5000) return errorResponse(res, 400, "VALIDATION_ERROR", "Thread body is required");
    const thread = await CourseDiscussionThread.create({
      courseId: req.params.courseId,
      authorId: req.user._id,
      title,
      body,
      status: "open",
      lastActivityAt: new Date(),
    });
    // Notify the other party (instructor or student) for communication.
    try {
      if (access.owner) {
        // instructor posted; notify enrolled students? avoid spamming everyone; skip.
      } else {
        await createNotification({
          userId: access.course.instructorId,
          title: "New course question",
          message: `New discussion in "${access.course.title}": ${title}`,
          type: "info",
          link: `/instructor/course/${req.params.courseId}/assessments`,
          sourceType: "discussion_thread",
          sourceId: thread._id,
          metadata: { courseId: String(req.params.courseId) },
        });
      }
    } catch (notifyError) {
      console.error(JSON.stringify({ level: "error", event: "discussion_notification_failed", message: notifyError.message }));
    }
    res.status(201).json({ success: true, data: thread });
  } catch (error) { next(error); }
});

router.get("/discussions/:threadId/messages", validateObjectIdParam("threadId"), async (req, res, next) => {
  try {
    const thread = await CourseDiscussionThread.findById(req.params.threadId).lean();
    if (!thread) return errorResponse(res, 404, "NOT_FOUND", "Thread not found");
    const access = await canAccessCourseDiscussion(req.user, thread.courseId);
    if (!access.ok) return errorResponse(res, access.status, access.code, access.message);
    if (String(thread.courseId) !== String(access.course._id)) return errorResponse(res, 403, "FORBIDDEN", "Cross-course access denied");
    const messages = await CourseDiscussionMessage.find({ threadId: thread._id, status: { $ne: "hidden" } })
      .sort({ createdAt: 1 }).limit(200).populate("authorId", "userName role").lean();
    res.json({ success: true, data: { thread, messages } });
  } catch (error) { next(error); }
});

router.post("/discussions/:threadId/messages", validateObjectIdParam("threadId"), async (req, res, next) => {
  try {
    const thread = await CourseDiscussionThread.findById(req.params.threadId);
    if (!thread) return errorResponse(res, 404, "NOT_FOUND", "Thread not found");
    const access = await canAccessCourseDiscussion(req.user, thread.courseId);
    if (!access.ok) return errorResponse(res, access.status, access.code, access.message);
    if (["closed", "hidden"].includes(thread.status) && !access.owner && req.user.role !== "admin") {
      return errorResponse(res, 409, "THREAD_CLOSED", "This thread is closed");
    }
    const body = String(req.body.body || "").trim();
    if (!body || body.length > 5000) return errorResponse(res, 400, "VALIDATION_ERROR", "Message body is required");
    const message = await CourseDiscussionMessage.create({
      threadId: thread._id,
      courseId: thread.courseId,
      authorId: req.user._id,
      body,
      status: "visible",
    });
    thread.lastActivityAt = new Date();
    if (access.owner && thread.status === "open") thread.status = "answered";
    await thread.save();

    try {
      // Notify thread author when someone else replies (student/instructor communication).
      if (String(thread.authorId) !== String(req.user._id)) {
        await createNotification({
          userId: thread.authorId,
          title: "New reply in course discussion",
          message: `Your thread "${thread.title}" received a reply.`,
          type: "info",
          link: `/course/${thread.courseId}/assessments`,
          sourceType: "discussion_message",
          sourceId: message._id,
          metadata: { threadId: String(thread._id), courseId: String(thread.courseId) },
        });
      }
    } catch (notifyError) {
      console.error(JSON.stringify({ level: "error", event: "discussion_reply_notification_failed", message: notifyError.message }));
    }

    res.status(201).json({ success: true, data: message });
  } catch (error) { next(error); }
});

router.post("/discussions/:threadId/report", validateObjectIdParam("threadId"), async (req, res, next) => {
  try {
    const thread = await CourseDiscussionThread.findById(req.params.threadId);
    if (!thread) return errorResponse(res, 404, "NOT_FOUND", "Thread not found");
    const access = await canAccessCourseDiscussion(req.user, thread.courseId);
    if (!access.ok) return errorResponse(res, access.status, access.code, access.message);
    const reason = String(req.body.reason || "").trim();
    if (reason.length < 3 || reason.length > 500) return errorResponse(res, 400, "VALIDATION_ERROR", "A report reason is required");
    thread.status = "reported";
    thread.reportReason = reason;
    await thread.save();
    res.json({ success: true, data: { _id: thread._id, status: thread.status } });
  } catch (error) { next(error); }
});

router.post("/discussions/messages/:messageId/report", validateObjectIdParam("messageId"), async (req, res, next) => {
  try {
    const message = await CourseDiscussionMessage.findById(req.params.messageId);
    if (!message) return errorResponse(res, 404, "NOT_FOUND", "Message not found");
    const access = await canAccessCourseDiscussion(req.user, message.courseId);
    if (!access.ok) return errorResponse(res, access.status, access.code, access.message);
    const reason = String(req.body.reason || "").trim();
    if (reason.length < 3 || reason.length > 500) return errorResponse(res, 400, "VALIDATION_ERROR", "A report reason is required");
    message.status = "reported";
    message.reportReason = reason;
    await message.save();
    res.json({ success: true, data: { _id: message._id, status: message.status } });
  } catch (error) { next(error); }
});

module.exports = router;
