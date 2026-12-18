const test = require("node:test");
const assert = require("node:assert/strict");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const AssignmentFile = require("../models/AssignmentFile");

function hasUniqueIndex(schema, fields) {
  return schema.indexes().some(([indexFields, options]) =>
    options.unique && Object.keys(fields).every((field) => indexFields[field] === fields[field])
  );
}

test("submission and quiz attempt histories have unique numbered attempts", () => {
  assert.equal(hasUniqueIndex(Submission.schema, { assignmentId: 1, studentId: 1, attemptNumber: 1 }), true);
  assert.equal(hasUniqueIndex(QuizAttempt.schema, { quizId: 1, studentId: 1, attemptNumber: 1 }), true);
});

test("assignment and quiz schema reject invalid score and question structures", () => {
  const assignment = new Assignment({
    courseId: "507f1f77bcf86cd799439011",
    instructorId: "507f1f77bcf86cd799439012",
    title: "",
    maxScore: 0,
  });
  const quiz = new Quiz({
    courseId: "507f1f77bcf86cd799439011",
    instructorId: "507f1f77bcf86cd799439012",
    title: "Quiz",
    questions: [{ type: "multiple_choice", prompt: "Q", options: ["A", "B"], correctOption: 2, points: 1 }],
  });
  assert.ok(assignment.validateSync());
  assert.ok(quiz.validateSync());
});

test("assignment file records identify an authorized owner and private provider asset", () => {
  const file = new AssignmentFile({
    assignmentId: "507f1f77bcf86cd799439011",
    courseId: "507f1f77bcf86cd799439012",
    uploaderId: "507f1f77bcf86cd799439013",
    role: "student_submission",
    publicId: "private/file",
    format: "pdf",
    originalName: "homework.pdf",
    mimeType: "application/pdf",
    bytes: 42,
  });
  assert.equal(file.validateSync(), undefined);
});
