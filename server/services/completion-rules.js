function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isAssignmentComplete(assignment, submissions = []) {
  return submissions.some((submission) =>
    String(submission.assignmentId) === String(assignment._id) &&
    ["submitted", "graded"].includes(submission.status)
  );
}

function isQuizComplete(quiz, attempts = []) {
  const requiredPercent = asNumber(quiz.passPercent);
  return attempts.some((attempt) => {
    if (
      String(attempt.quizId) !== String(quiz._id) ||
      attempt.status !== "submitted" ||
      attempt.score === undefined ||
      attempt.score === null ||
      asNumber(attempt.maxScore) <= 0
    ) {
      return false;
    }
    return requiredPercent <= 0 || (asNumber(attempt.score) / asNumber(attempt.maxScore)) * 100 >= requiredPercent;
  });
}

module.exports = { isAssignmentComplete, isQuizComplete };
