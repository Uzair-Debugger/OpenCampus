const crypto = require("crypto");
const mongoose = require("mongoose");

const Certificate = require("../models/Certificate");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const User = require("../models/User");
const LessonProgress = require("../models/LessonProgress");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const { flattenCourseLessons } = require("./course-content");
const { isAssignmentComplete, isQuizComplete } = require("./completion-rules");
const { parsePagination } = require("./analytics-service");
const notificationService = require("./notification-service");
const auditService = require("./audit-service");

const TEMPLATE_VERSION = "v1";

function serviceError(status, code, message, details = []) {
  return Object.assign(new Error(message), { status, code, details });
}

function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Pure eligibility rule. Completion evidence is derived only from canonical
 * LessonProgress, Submission, and QuizAttempt records.
 */
function evaluateCertificateEligibility({
  lessons = [],
  lessonProgress = [],
  assignments = [],
  submissions = [],
  quizzes = [],
  quizAttempts = [],
} = {}) {
  const completedLessonIds = new Set(
    lessonProgress.filter((item) => item.completed === true).map((item) => String(item.lessonId))
  );
  const missingLessons = lessons
    .filter((lesson) => !completedLessonIds.has(String(lesson._id)))
    .map((lesson) => ({ id: String(lesson._id), title: lesson.title || "Lesson" }));

  const missingAssignments = assignments
    .filter((assignment) => !isAssignmentComplete(assignment, submissions))
    .map((assignment) => ({ id: String(assignment._id), title: assignment.title || "Assignment" }));

  const missingQuizzes = quizzes
    .filter((quiz) => !isQuizComplete(quiz, quizAttempts))
    .map((quiz) => ({ id: String(quiz._id), title: quiz.title || "Quiz" }));

  const reasons = [];
  if (missingLessons.length) reasons.push("All required lessons must be completed");
  if (missingAssignments.length) reasons.push("All required assignments must be submitted");
  if (missingQuizzes.length) reasons.push("All required quizzes must be passed");
  if (!lessons.length && !assignments.length && !quizzes.length) {
    reasons.push("Course has no completable requirements");
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    missing: { lessons: missingLessons, assignments: missingAssignments, quizzes: missingQuizzes },
    evidence: {
      lessonsRequired: lessons.length,
      lessonsCompleted: lessons.length - missingLessons.length,
      assignmentsRequired: assignments.length,
      assignmentsSatisfied: assignments.length - missingAssignments.length,
      quizzesRequired: quizzes.length,
      quizzesSatisfied: quizzes.length - missingQuizzes.length,
    },
  };
}

function getCompletionDate({ enrollment, eligibility, issueDate }) {
  const events = [
    ...(enrollment.completedAt ? [enrollment.completedAt] : []),
    ...eligibility.lessonProgress
      .filter((item) => item.completed)
      .map((item) => item.completedAt || item.updatedAt || item.dateViewed),
  ];

  eligibility.assignments.forEach((assignment) => {
    const submission = eligibility.submissions
      .filter((item) =>
        String(item.assignmentId) === String(assignment._id) &&
        ["submitted", "graded"].includes(item.status) &&
        item.submittedAt
      )
      .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))[0];
    if (submission) events.push(submission.submittedAt);
  });

  eligibility.quizzes.forEach((quiz) => {
    const passedAttempt = eligibility.quizAttempts
      .filter((attempt) =>
        String(attempt.quizId) === String(quiz._id) &&
        isQuizComplete(quiz, [attempt]) &&
        attempt.submittedAt
      )
      .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))[0];
    if (passedAttempt) events.push(passedAttempt.submittedAt);
  });

  const completedAt = events
    .map((value) => new Date(value))
    .filter((date) => !Number.isNaN(date.getTime()) && date <= issueDate)
    .sort((a, b) => b - a)[0];
  return completedAt || issueDate;
}

function generateVerificationId(now = new Date()) {
  const year = now.getUTCFullYear();
  return `OC-${year}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
}

async function buildEligibility({ enrollment, course }) {
  const lessons = flattenCourseLessons(course);
  const [
    lessonProgress,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
  ] = await Promise.all([
    LessonProgress.find({ enrollmentId: enrollment._id }).lean(),
    Assignment.find({ courseId: enrollment.courseId }).lean(),
    Submission.find({ studentId: enrollment.userId, courseId: enrollment.courseId }).lean(),
    Quiz.find({ courseId: enrollment.courseId }).lean(),
    QuizAttempt.find({ studentId: enrollment.userId, courseId: enrollment.courseId }).lean(),
  ]);

  return {
    ...evaluateCertificateEligibility({ lessons, lessonProgress, assignments, submissions, quizzes, quizAttempts }),
    lessons,
    lessonProgress,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
  };
}

async function issueCertificate({ userId, courseId, actor = null }) {
  if (!mongoose.isValidObjectId(courseId)) {
    throw serviceError(400, "INVALID_ID", "Invalid course id");
  }

  const [enrollment, course, user] = await Promise.all([
    Enrollment.findOne({ userId, courseId }).lean(),
    Course.findById(courseId).lean(),
    User.findById(userId).lean(),
  ]);
  if (!enrollment) throw serviceError(403, "NOT_ENROLLED", "Enroll in this course before requesting a certificate");
  if (enrollment.status === "cancelled") {
    throw serviceError(403, "ENROLLMENT_CANCELLED", "This enrollment is not eligible for a certificate");
  }
  if (!course) throw serviceError(404, "NOT_FOUND", "Course not found");

  const existing = await Certificate.findOne({ userId, courseId }).lean();
  if (existing) return { certificate: existing, alreadyIssued: true };

  const eligibility = await buildEligibility({ enrollment, course });
  if (!eligibility.eligible) {
    throw serviceError(409, "CERTIFICATE_NOT_ELIGIBLE", "Course requirements are not complete", [
      ...eligibility.missing.lessons.map((item) => ({ field: "lesson", message: item.title })),
      ...eligibility.missing.assignments.map((item) => ({ field: "assignment", message: item.title })),
      ...eligibility.missing.quizzes.map((item) => ({ field: "quiz", message: item.title })),
      ...eligibility.reasons.map((message) => ({ field: "requirements", message })),
    ]);
  }

  const issueDate = new Date();
  const evidence = {
    ...eligibility.evidence,
    completedAt: getCompletionDate({ enrollment, eligibility, issueDate }),
  };

  try {
    const certificate = await Certificate.create({
      verificationId: generateVerificationId(issueDate),
      userId,
      courseId,
      enrollmentId: enrollment._id,
      courseTitleSnapshot: course.title || "Course",
      issueDate,
      status: "valid",
      templateVersion: TEMPLATE_VERSION,
      evidence,
    });

    if (enrollment.status !== "completed") {
      await Enrollment.updateOne(
        { _id: enrollment._id },
        { $set: { status: "completed", completedAt: issueDate } }
      );
    }

    await Promise.all([
      notificationService.createNotification({
        userId,
        title: "Certificate issued",
        message: `Your certificate for ${certificate.courseTitleSnapshot} is ready.`,
        type: "success",
        link: `/certificates/${certificate._id}`,
        sourceType: "certificate",
        sourceId: certificate._id,
      }).catch((error) => {
        console.error(JSON.stringify({
          level: "warn",
          event: "certificate_notification_failed",
          message: error.message,
        }));
      }),
      auditService.recordAuditEvent({
        actor: actor || { _id: userId, role: user?.role || "student" },
        action: "certificate.issued",
        targetType: "Certificate",
        targetId: certificate._id,
        summary: `Certificate issued for course ${course.title || courseId}`,
        metadata: { verificationId: certificate.verificationId, courseId: String(courseId) },
      }),
    ]);

    return { certificate, alreadyIssued: false };
  } catch (error) {
    if (error?.code === 11000) {
      const raced = await Certificate.findOne({ userId, courseId }).lean();
      if (raced) return { certificate: raced, alreadyIssued: true };
    }
    throw error;
  }
}

async function listMyCertificates({ userId, query = {} }) {
  const pagination = parsePagination(query);
  const [items, total] = await Promise.all([
    Certificate.find({ userId })
      .sort({ issueDate: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Certificate.countDocuments({ userId }),
  ]);
  return {
    items,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      pages: Math.ceil(total / pagination.limit),
    },
  };
}

async function getMyCertificate({ userId, certificateId }) {
  if (!mongoose.isValidObjectId(certificateId)) return null;
  return Certificate.findOne({ _id: certificateId, userId }).lean();
}

/** Public verification returns the minimum metadata needed to confirm a credential. */
async function verifyCertificate(verificationId) {
  const certificate = await Certificate.findOne({ verificationId: String(verificationId || "").trim() })
    .select("verificationId status courseTitleSnapshot issueDate templateVersion")
    .lean();
  if (!certificate) return null;
  return {
    verificationId: certificate.verificationId,
    valid: certificate.status === "valid",
    courseTitle: certificate.courseTitleSnapshot,
    issueDate: certificate.issueDate,
    templateVersion: certificate.templateVersion,
  };
}

module.exports = {
  evaluateCertificateEligibility,
  getCompletionDate,
  generateVerificationId,
  issueCertificate,
  buildEligibility,
  listMyCertificates,
  getMyCertificate,
  verifyCertificate,
};
