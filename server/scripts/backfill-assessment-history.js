require("dotenv").config();
const mongoose = require("mongoose");
const { validateEnvironment } = require("../config/environment");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");

async function backfillAssignments() {
  const assignments = await Assignment.find({ "submissions.0": { $exists: true } }).lean();
  let migrated = 0;
  for (const assignment of assignments) {
    const submissions = [...assignment.submissions].sort(
      (a, b) => new Date(a.submittedAt || 0) - new Date(b.submittedAt || 0)
    );
    const attemptByStudent = new Map();
    for (const submission of submissions) {
      const studentId = String(submission.studentId);
      const attemptNumber = (attemptByStudent.get(studentId) || 0) + 1;
      attemptByStudent.set(studentId, attemptNumber);
      const exists = await Submission.exists({
        assignmentId: assignment._id,
        studentId: submission.studentId,
        attemptNumber,
      });
      if (exists) continue;
      await Submission.create({
        assignmentId: assignment._id,
        courseId: assignment.courseId,
        studentId: submission.studentId,
        attemptNumber,
        content: submission.content || "",
        legacyFileUrl: submission.fileUrl || "",
        submittedAt: submission.submittedAt || assignment.updatedAt || new Date(),
        ...(submission.score === undefined ? {} : { score: submission.score }),
        feedback: submission.feedback || "",
        ...(submission.gradedAt ? { gradedAt: submission.gradedAt } : {}),
        status: submission.gradedAt ? "graded" : "submitted",
      });
      migrated += 1;
    }
  }
  return migrated;
}

async function backfillQuizzes() {
  const quizzes = await Quiz.find({ "attempts.0": { $exists: true } }).lean();
  let migrated = 0;
  for (const quiz of quizzes) {
    const attemptByStudent = new Map();
    const attempts = [...quiz.attempts].sort(
      (a, b) => new Date(a.submittedAt || 0) - new Date(b.submittedAt || 0)
    );
    for (const attempt of attempts) {
      const studentId = String(attempt.studentId);
      const attemptNumber = (attemptByStudent.get(studentId) || 0) + 1;
      attemptByStudent.set(studentId, attemptNumber);
      const exists = await QuizAttempt.exists({
        quizId: quiz._id,
        studentId: attempt.studentId,
        attemptNumber,
      });
      if (exists) continue;
      const submittedAt = attempt.submittedAt || quiz.updatedAt || new Date();
      await QuizAttempt.create({
        quizId: quiz._id,
        courseId: quiz.courseId,
        studentId: attempt.studentId,
        attemptNumber,
        answers: attempt.answers || [],
        score: attempt.score || 0,
        maxScore: attempt.maxScore || 0,
        startedAt: new Date(new Date(submittedAt).getTime() - (quiz.timeLimitMinutes || 30) * 60000),
        expiresAt: submittedAt,
        submittedAt,
        status: "submitted",
      });
      migrated += 1;
    }
  }
  return { migrated, quizCount: quizzes.length };
}

async function main() {
  const { mongoUri } = validateEnvironment();
  await mongoose.connect(mongoUri);
  const assignmentCount = await backfillAssignments();
  const quizResult = await backfillQuizzes();
  console.info(JSON.stringify({
    event: "assessment_history_backfill_complete",
    assignmentSubmissions: assignmentCount,
    quizAttempts: quizResult.migrated,
    quizzesScanned: quizResult.quizCount,
  }));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(JSON.stringify({ event: "assessment_history_backfill_failed", message: error.message }));
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
