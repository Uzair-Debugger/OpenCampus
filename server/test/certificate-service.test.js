const test = require("node:test");
const assert = require("node:assert/strict");

const Certificate = require("../models/Certificate");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const User = require("../models/User");
const LessonProgress = require("../models/LessonProgress");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const notificationService = require("../services/notification-service");
const auditService = require("../services/audit-service");
const {
  evaluateCertificateEligibility,
  getCompletionDate,
  generateVerificationId,
  issueCertificate,
  verifyCertificate,
} = require("../services/certificate-service");

const courseId = "65b000000000000000000002";
const userId = "65b000000000000000000001";

function makeCourse() {
  return {
    _id: courseId,
    title: "Complete Course",
    modules: [],
    curriculum: [{ _id: "lesson-1", title: "Lesson 1" }],
  };
}

function makeEnrollment(status = "completed") {
  return {
    _id: "65b000000000000000000009",
    userId,
    courseId,
    status,
    completedAt: new Date("2026-06-01T00:00:00.000Z"),
  };
}

function lean(value) {
  return { lean: async () => value };
}

function findOne(value) {
  return () => lean(value);
}

async function withStubs(stubs, run) {
  const originals = stubs.map(([object, name]) => [object, name, object[name]]);
  stubs.forEach(([object, name, value]) => {
    object[name] = value;
  });
  try {
    await run();
  } finally {
    originals.forEach(([object, name, value]) => {
      object[name] = value;
    });
  }
}

test("eligibility passes only when every lesson and assessment is complete", () => {
  const result = evaluateCertificateEligibility({
    lessons: [{ _id: "l1" }, { _id: "l2" }],
    lessonProgress: [{ lessonId: "l1", completed: true }, { lessonId: "l2", completed: true }],
    assignments: [{ _id: "a1" }],
    submissions: [{ assignmentId: "a1", status: "graded" }],
    quizzes: [{ _id: "q1", passPercent: 70 }],
    quizAttempts: [{ quizId: "q1", status: "submitted", score: 8, maxScore: 10 }],
  });
  assert.equal(result.eligible, true);
  assert.deepEqual(result.evidence, {
    lessonsRequired: 2,
    lessonsCompleted: 2,
    assignmentsRequired: 1,
    assignmentsSatisfied: 1,
    quizzesRequired: 1,
    quizzesSatisfied: 1,
  });
});

test("missing required lesson or assessment blocks eligibility", () => {
  const missingLesson = evaluateCertificateEligibility({
    lessons: [{ _id: "l1" }, { _id: "l2" }],
    lessonProgress: [{ lessonId: "l1", completed: true }],
    assignments: [{ _id: "a1" }],
    submissions: [],
    quizzes: [{ _id: "q1" }],
    quizAttempts: [],
  });
  assert.equal(missingLesson.eligible, false);
  assert.equal(missingLesson.missing.lessons.length, 1);
  assert.equal(missingLesson.missing.assignments.length, 1);
  assert.equal(missingLesson.missing.quizzes.length, 1);

  const failedQuiz = evaluateCertificateEligibility({
    lessons: [{ _id: "l1" }],
    lessonProgress: [{ lessonId: "l1", completed: true }],
    quizzes: [{ _id: "q1", passPercent: 70 }],
    quizAttempts: [{ quizId: "q1", status: "submitted", score: 5, maxScore: 10 }],
  });
  assert.equal(failedQuiz.eligible, false);
  assert.equal(failedQuiz.missing.quizzes.length, 1);

  const emptyCourse = evaluateCertificateEligibility({});
  assert.equal(emptyCourse.eligible, false);
  assert.match(emptyCourse.reasons.join(" "), /no completable requirements/);
});

test("a submitted quiz without a valid score cannot satisfy the completion requirement", () => {
  const result = evaluateCertificateEligibility({
    lessons: [{ _id: "l1" }],
    lessonProgress: [{ lessonId: "l1", completed: true }],
    quizzes: [{ _id: "q1", passPercent: 0 }],
    quizAttempts: [{ quizId: "q1", status: "submitted", maxScore: 0 }],
  });
  assert.equal(result.eligible, false);
  assert.equal(result.missing.quizzes.length, 1);
});

test("certificate completion evidence uses the latest required completion event", () => {
  const issueDate = new Date("2026-06-10T00:00:00.000Z");
  const completedAt = getCompletionDate({
    enrollment: { completedAt: new Date("2026-06-01T00:00:00.000Z") },
    issueDate,
    eligibility: {
      lessonProgress: [{ completed: true, completedAt: new Date("2026-06-02T00:00:00.000Z") }],
      assignments: [{ _id: "a1" }],
      submissions: [{ assignmentId: "a1", status: "submitted", submittedAt: new Date("2026-06-03T00:00:00.000Z") }],
      quizzes: [],
      quizAttempts: [],
    },
  });
  assert.equal(completedAt.toISOString(), "2026-06-03T00:00:00.000Z");
});

test("verification IDs are unique-looking and UTC-year stamped", () => {
  const id = generateVerificationId(new Date("2026-01-01T00:00:00.000Z"));
  assert.match(id, /^OC-2026-[0-9A-F]{16}$/);
  assert.notEqual(generateVerificationId(), generateVerificationId());
});

test("certificate issuance is idempotent for one enrollment", async () => {
  let createCalls = 0;
  const stubs = [
    [Enrollment, "findOne", findOne(makeEnrollment())],
    [Course, "findById", findOne(makeCourse())],
    [User, "findById", findOne({ _id: userId, role: "student" })],
    [Certificate, "findOne", findOne(null)],
    [LessonProgress, "find", () => lean([{ lessonId: "lesson-1", completed: true }])],
    [Assignment, "find", () => lean([])],
    [Submission, "find", () => lean([])],
    [Quiz, "find", () => lean([])],
    [QuizAttempt, "find", () => lean([])],
    [Enrollment, "updateOne", async () => ({ modifiedCount: 0 })],
    [notificationService, "createNotification", async () => ({})],
    [auditService, "recordAuditEvent", async () => ({})],
    [Certificate, "create", async (doc) => {
      createCalls += 1;
      return { _id: "cert-1", ...doc };
    }],
  ];

  await withStubs(stubs, async () => {
    const first = await issueCertificate({ userId, courseId });
    assert.equal(first.alreadyIssued, false);
    assert.equal(createCalls, 1);
    assert.equal(first.certificate.evidence.lessonsCompleted, 1);
    assert.match(first.certificate.verificationId, /^OC-\d{4}-[0-9A-F]{16}$/);

    // Simulate the unique index winning a concurrent request.
    Certificate.findOne = findOne({ verificationId: "OC-2026-AAAAAAAAAAAAAAAA" });
    const second = await issueCertificate({ userId, courseId });
    assert.equal(second.alreadyIssued, true);
    assert.equal(createCalls, 1);
  });
});

test("uncomplete requirements are rejected with field details", async () => {
  await withStubs([
    [Enrollment, "findOne", findOne(makeEnrollment("active"))],
    [Course, "findById", findOne(makeCourse())],
    [User, "findById", findOne({ _id: userId, role: "student" })],
    [Certificate, "findOne", findOne(null)],
    [LessonProgress, "find", () => lean([])],
    [Assignment, "find", () => lean([])],
    [Submission, "find", () => lean([])],
    [Quiz, "find", () => lean([])],
    [QuizAttempt, "find", () => lean([])],
  ], async () => {
    await assert.rejects(
      () => issueCertificate({ userId, courseId }),
      (error) => error.status === 409 && error.code === "CERTIFICATE_NOT_ELIGIBLE" && error.details.length > 0
    );
  });
});

test("public verification exposes only minimal safe metadata", async () => {
  await withStubs([
    [Certificate, "findOne", () => ({
      select: () => lean({
        verificationId: "OC-2026-ABCDEF0123456789",
        status: "valid",
        courseTitleSnapshot: "Complete Course",
        issueDate: new Date("2026-06-01T00:00:00.000Z"),
        templateVersion: "v1",
      }),
    })],
  ], async () => {
    const result = await verifyCertificate("OC-2026-ABCDEF0123456789");
    assert.deepEqual(Object.keys(result).sort(), [
      "courseTitle", "issueDate", "templateVersion", "valid", "verificationId",
    ]);
    assert.equal(result.valid, true);
    assert.equal(result.userId, undefined);
    assert.equal(result.evidence, undefined);
  });
});
