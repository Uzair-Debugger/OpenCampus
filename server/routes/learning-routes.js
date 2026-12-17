const express = require("express");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const Course = require("../models/Course");
const Assignment = require("../models/Assignment");
const Quiz = require("../models/Quiz");
const Review = require("../models/Review");
const Notification = require("../models/Notification");
const CourseProgress = require("../models/CourseProgress");
const StudentCourses = require("../models/StudentCourses");
const { validateObjectIdParam } = require("../middleware/validation");
const router = express.Router();

router.use(authenticate);

const ensureEnrolled = async (userId, courseId) => {
  const record = await StudentCourses.findOne({ userId });
  return record?.courses?.some((item) => String(item.courseId) === String(courseId));
};

router.post("/courses/:courseId/reviews", validateObjectIdParam("courseId"), authorize("student"), async (req, res, next) => {
  try {
    if (!(await ensureEnrolled(req.user._id, req.params.courseId))) {
      return res.status(403).json({ success: false, message: "Enroll before reviewing this course" });
    }
    if (!req.body.rating || req.body.rating < 1 || req.body.rating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }
    const review = await Review.findOneAndUpdate(
      { courseId: req.params.courseId, studentId: req.user._id },
      { rating: req.body.rating, comment: req.body.comment || "" },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({ success: true, data: review });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/reviews", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const [reviews, summary] = await Promise.all([
      Review.find({ courseId: req.params.courseId }).populate("studentId", "userName").sort({ createdAt: -1 }),
      Review.aggregate([
        { $match: { courseId: new (require("mongoose").Types.ObjectId)(req.params.courseId) } },
        { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }
      ])
    ]);
    res.json({ success: true, data: { reviews, summary: summary[0] || { average: 0, count: 0 } } });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/assignments", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    const isOwner = String(course.instructorId) === String(req.user._id);
    if (!isOwner && !(await ensureEnrolled(req.user._id, req.params.courseId))) {
      return res.status(403).json({ success: false, message: "Course access required" });
    }
    const assignments = await Assignment.find({ courseId: req.params.courseId }).sort({ dueAt: 1 }).lean();
    const safeAssignments = isOwner || req.user.role === "admin"
      ? assignments
      : assignments.map((assignment) => ({
          ...assignment,
          submissions: assignment.submissions?.filter((submission) => String(submission.studentId) === String(req.user._id)) || []
        }));
    res.json({ success: true, data: safeAssignments });
  } catch (error) { next(error); }
});

router.post("/courses/:courseId/assignments", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to manage this course" });
    }
    const assignment = await Assignment.create({
      courseId: req.params.courseId,
      instructorId: req.user._id,
      title: req.body.title,
      instructions: req.body.instructions || "",
      dueAt: req.body.dueAt,
      maxScore: req.body.maxScore || 100
    });
    res.status(201).json({ success: true, data: assignment });
  } catch (error) { next(error); }
});

router.post("/assignments/:id/submissions", validateObjectIdParam("id"), authorize("student"), async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    if (!(await ensureEnrolled(req.user._id, assignment.courseId))) {
      return res.status(403).json({ success: false, message: "Enroll before submitting" });
    }
    const existing = assignment.submissions.find((item) => String(item.studentId) === String(req.user._id));
    if (existing) {
      existing.content = req.body.content || "";
      existing.fileUrl = req.body.fileUrl || "";
      existing.submittedAt = new Date();
    } else {
      assignment.submissions.push({ studentId: req.user._id, content: req.body.content || "", fileUrl: req.body.fileUrl || "" });
    }
    await assignment.save();
    res.status(200).json({ success: true, data: assignment });
  } catch (error) { next(error); }
});

router.patch("/assignments/:id/submissions/:studentId/grade", validateObjectIdParam("id"), validateObjectIdParam("studentId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    const course = await Course.findById(assignment.courseId).select("instructorId");
    if (req.user.role !== "admin" && String(course?.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to grade this course" });
    }
    const submission = assignment.submissions.find((item) => String(item.studentId) === req.params.studentId);
    if (!submission) return res.status(404).json({ success: false, message: "Submission not found" });
    if (req.body.score < 0 || req.body.score > assignment.maxScore) {
      return res.status(400).json({ success: false, message: `Score must be between 0 and ${assignment.maxScore}` });
    }
    submission.score = req.body.score;
    submission.feedback = req.body.feedback || "";
    submission.gradedAt = new Date();
    await assignment.save();
    await Notification.create({ userId: req.params.studentId, title: "Assignment graded", message: `${assignment.title}: ${submission.score}/${assignment.maxScore}`, type: "success", link: `/student-courses` });
    res.json({ success: true, data: submission });
  } catch (error) { next(error); }
});

router.get("/courses/:courseId/quizzes", validateObjectIdParam("courseId"), async (req, res, next) => {
  try {
    const quizzes = await Quiz.find({ courseId: req.params.courseId }).select("-attempts").lean();
    const safeQuizzes = req.user.role === "student"
      ? quizzes.map((quiz) => ({
          ...quiz,
          questions: quiz.questions.map(({ correctOption, ...question }) => question)
        }))
      : quizzes;
    res.json({ success: true, data: safeQuizzes });
  } catch (error) { next(error); }
});

router.post("/courses/:courseId/quizzes", validateObjectIdParam("courseId"), authorize("instructor", "admin"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId).select("instructorId");
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to manage this course" });
    }
    if (!req.body.title || !Array.isArray(req.body.questions) || !req.body.questions.length) {
      return res.status(400).json({ success: false, message: "Title and at least one question are required" });
    }
    const quiz = await Quiz.create({ courseId: req.params.courseId, instructorId: req.user._id, title: req.body.title, timeLimitMinutes: req.body.timeLimitMinutes || 30, questions: req.body.questions });
    res.status(201).json({ success: true, data: quiz });
  } catch (error) { next(error); }
});

router.post("/quizzes/:id/attempt", validateObjectIdParam("id"), authorize("student"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    if (!Array.isArray(req.body.answers) || req.body.answers.length !== quiz.questions.length) {
      return res.status(400).json({ success: false, message: "Every question must be answered" });
    }
    let score = 0, maxScore = 0;
    quiz.questions.forEach((question, index) => {
      maxScore += question.points;
      if (Number(req.body.answers[index]) === question.correctOption) score += question.points;
    });
    quiz.attempts.push({ studentId: req.user._id, answers: req.body.answers, score, maxScore });
    await quiz.save();
    res.status(201).json({ success: true, data: { score, maxScore } });
  } catch (error) { next(error); }
});

router.get("/notifications", async (req, res, next) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, data: notifications });
  } catch (error) { next(error); }
});

router.patch("/notifications/:id/read", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { readAt: new Date() }, { new: true });
    if (!notification) return res.status(404).json({ success: false, message: "Notification not found" });
    res.json({ success: true, data: notification });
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

module.exports = router;
