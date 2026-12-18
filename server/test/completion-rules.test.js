const test = require("node:test");
const assert = require("node:assert/strict");
const { isAssignmentComplete, isQuizComplete } = require("../services/completion-rules");

test("assignment completion requires a submission for that assignment", () => {
  const assignment = { _id: "a1" };
  assert.equal(isAssignmentComplete(assignment, [{ assignmentId: "a2", status: "submitted" }]), false);
  assert.equal(isAssignmentComplete(assignment, [{ assignmentId: "a1", status: "graded" }]), true);
});

test("quiz completion requires a scored submitted attempt meeting its pass threshold", () => {
  const quiz = { _id: "q1", passPercent: 70 };
  assert.equal(isQuizComplete(quiz, [{ quizId: "q1", status: "submitted", score: 6, maxScore: 10 }]), false);
  assert.equal(isQuizComplete(quiz, [{ quizId: "q1", status: "submitted", score: 7, maxScore: 10 }]), true);
  assert.equal(isQuizComplete(quiz, [{ quizId: "q1", status: "submitted", maxScore: 10 }]), false);
  assert.equal(isQuizComplete(quiz, [{ quizId: "q1", status: "in_progress", score: 10, maxScore: 10 }]), false);
});
