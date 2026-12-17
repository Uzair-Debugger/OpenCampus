const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateAssignmentInput,
  validateQuizInput,
  scoreQuiz,
  canReleaseResult,
  sanitizeQuizForStudent,
  isAllowedAssignmentFile,
} = require("../services/assessment-service");

test("assignment validation rejects invalid score, title, and attempt rules", () => {
  const details = validateAssignmentInput({
    title: " ",
    maxScore: -1,
    maxAttempts: 1.5,
    dueAt: "not-a-date",
  });
  assert.deepEqual(details.map(({ field }) => field), ["title", "maxScore", "maxAttempts", "dueAt"]);
});

test("quiz validation enforces supported question structures and limits", () => {
  const details = validateQuizInput({
    title: "Quiz",
    timeLimitMinutes: 0,
    questions: [{
      type: "true_false",
      prompt: "Fact?",
      options: ["True", "False", "Maybe"],
      correctOption: 3,
      points: 0,
    }],
  });
  assert.deepEqual(details.map(({ field }) => field), [
    "questions.0.options",
    "questions.0.correctOption",
    "questions.0.points",
    "timeLimitMinutes",
  ]);
});

test("quiz score derives exclusively from validated answers and server question data", () => {
  const questions = [
    { options: ["A", "B"], correctOption: 1, points: 2 },
    { options: ["True", "False"], correctOption: 0, points: 1 },
  ];
  assert.deepEqual(scoreQuiz(questions, [1, 0]), { score: 3, maxScore: 3 });
  assert.throws(() => scoreQuiz(questions, [1]), { code: "INCOMPLETE_ANSWERS" });
  assert.throws(() => scoreQuiz(questions, [1, 9]), { code: "INVALID_ANSWER" });
});

test("quiz result release follows its configured policy", () => {
  const now = new Date("2025-01-02T00:00:00Z");
  assert.equal(canReleaseResult({ resultRelease: "immediate" }, now), true);
  assert.equal(canReleaseResult({ resultRelease: "instructor" }, now), false);
  assert.equal(canReleaseResult({ resultRelease: "instructor", resultsReleasedAt: now }, now), true);
  assert.equal(canReleaseResult({ resultRelease: "after_due", dueAt: "2025-01-03T00:00:00Z" }, now), false);
  assert.equal(canReleaseResult({ resultRelease: "after_due", dueAt: "2025-01-01T00:00:00Z" }, now), true);
});

test("student quiz projection never contains correct answers or stored attempts", () => {
  const safe = sanitizeQuizForStudent({
    title: "Quiz",
    attempts: [{ score: 100 }],
    questions: [{ type: "multiple_choice", prompt: "Question", options: ["A", "B"], correctOption: 1, points: 2 }],
  });

  test("assignment file upload requires an allowlisted extension and matching MIME", () => {
    assert.equal(isAllowedAssignmentFile("homework.pdf", "application/pdf"), true);
    assert.equal(isAllowedAssignmentFile("homework.pdf", "text/html"), false);
    assert.equal(isAllowedAssignmentFile("payload.exe", "application/pdf"), false);
  });
  assert.equal("attempts" in safe, false);
  assert.equal("correctOption" in safe.questions[0], false);
  assert.equal(safe.questions[0].prompt, "Question");
});
