const path = require("path");

const assignmentFileTypes = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".csv": "text/csv",
};

function validateAssignmentInput(input) {
  const details = [];
  if (typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 160) {
    details.push({ field: "title", message: "Title is required and must be 160 characters or fewer" });
  }
  if (input.instructions !== undefined && (typeof input.instructions !== "string" || input.instructions.length > 20000)) {
    details.push({ field: "instructions", message: "Instructions must be 20,000 characters or fewer" });
  }
  if (input.maxScore !== undefined && (!Number.isFinite(Number(input.maxScore)) || Number(input.maxScore) < 1 || Number(input.maxScore) > 100000)) {
    details.push({ field: "maxScore", message: "Maximum score must be between 1 and 100000" });
  }
  if (input.maxAttempts !== undefined && (!Number.isInteger(Number(input.maxAttempts)) || Number(input.maxAttempts) < 1 || Number(input.maxAttempts) > 20)) {
    details.push({ field: "maxAttempts", message: "Maximum attempts must be between 1 and 20" });
  }
  if (input.dueAt && Number.isNaN(Date.parse(input.dueAt))) {
    details.push({ field: "dueAt", message: "Due date must be a valid date" });
  }
  return details;
}

function validateQuizInput(input) {
  const details = [];
  if (typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 160) {
    details.push({ field: "title", message: "Title is required and must be 160 characters or fewer" });
  }
  if (!Array.isArray(input.questions) || input.questions.length < 1 || input.questions.length > 100) {
    details.push({ field: "questions", message: "A quiz must have between 1 and 100 questions" });
    return details;
  }
  input.questions.forEach((question, index) => {
    const field = `questions.${index}`;
    if (!question || typeof question.prompt !== "string" || !question.prompt.trim()) {
      details.push({ field: `${field}.prompt`, message: "Question text is required" });
    }
    if (!question || !["multiple_choice", "true_false"].includes(question.type || "multiple_choice")) {
      details.push({ field: `${field}.type`, message: "Question type is invalid" });
    }
    const options = question?.options;
    if (!Array.isArray(options) || options.length !== ((question?.type || "multiple_choice") === "true_false" ? 2 : options.length) || options.length < 2 || options.some((option) => typeof option !== "string" || !option.trim())) {
      details.push({ field: `${field}.options`, message: "Provide at least two non-empty answer options" });
    }
    if (!Number.isInteger(question?.correctOption) || question.correctOption < 0 || !Array.isArray(options) || question.correctOption >= options.length) {
      details.push({ field: `${field}.correctOption`, message: "Correct answer must reference one of the options" });
    }
    if (question?.points !== undefined && (!Number.isFinite(Number(question.points)) || Number(question.points) <= 0 || Number(question.points) > 10000)) {
      details.push({ field: `${field}.points`, message: "Question points must be greater than zero" });
    }
  });
  if (input.timeLimitMinutes !== undefined && (!Number.isInteger(Number(input.timeLimitMinutes)) || Number(input.timeLimitMinutes) < 1 || Number(input.timeLimitMinutes) > 480)) {
    details.push({ field: "timeLimitMinutes", message: "Time limit must be between 1 and 480 minutes" });
  }
  if (input.maxAttempts !== undefined && (!Number.isInteger(Number(input.maxAttempts)) || Number(input.maxAttempts) < 1 || Number(input.maxAttempts) > 20)) {
    details.push({ field: "maxAttempts", message: "Maximum attempts must be between 1 and 20" });
  }
  if (input.passPercent !== undefined && (!Number.isFinite(Number(input.passPercent)) || Number(input.passPercent) < 0 || Number(input.passPercent) > 100)) {
    details.push({ field: "passPercent", message: "Pass percentage must be between 0 and 100" });
  }
  if (input.resultRelease !== undefined && !["immediate", "after_due", "instructor"].includes(input.resultRelease)) {
    details.push({ field: "resultRelease", message: "Result release policy is invalid" });
  }
  if (input.resultRelease === "after_due" && !input.dueAt) {
    details.push({ field: "dueAt", message: "A deadline is required when results are released after the due date" });
  }
  return details;
}

function scoreQuiz(questions, answers) {
  if (!Array.isArray(answers) || answers.length !== questions.length) {
    const error = new Error("Every question must be answered");
    error.status = 400;
    error.code = "INCOMPLETE_ANSWERS";
    throw error;
  }
  let score = 0;
  let maxScore = 0;
  questions.forEach((question, index) => {
    const answer = answers[index];
    if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) {
      const error = new Error("One or more answers are invalid");
      error.status = 400;
      error.code = "INVALID_ANSWER";
      throw error;
    }
    maxScore += question.points;
    if (answer === question.correctOption) score += question.points;
  });
  return { score, maxScore };
}

function canReleaseResult(quiz, now = new Date()) {
  if (quiz.resultRelease === "instructor") return Boolean(quiz.resultsReleasedAt);
  if (quiz.resultRelease === "after_due") return Boolean(quiz.dueAt && new Date(quiz.dueAt) <= now);
  return true;
}

function sanitizeQuizForStudent(quiz) {
  const { questions, attempts, ...safeQuiz } = quiz;
  return {
    ...safeQuiz,
    questions: questions.map(({ type, prompt, options, points }) => ({ type, prompt, options, points })),
  };
}

function isAllowedAssignmentFile(originalName, mimeType) {
  const extension = path.extname(path.basename(String(originalName || ""))).toLowerCase();
  return assignmentFileTypes[extension] === mimeType;
}

module.exports = {
  validateAssignmentInput,
  validateQuizInput,
  scoreQuiz,
  canReleaseResult,
  sanitizeQuizForStudent,
  isAllowedAssignmentFile,
};

