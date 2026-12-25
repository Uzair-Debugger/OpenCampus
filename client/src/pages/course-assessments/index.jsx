import { ArrowLeft, FileText, ListChecks } from "lucide-react";
import QuizPanel from "./quiz-panel";
import "./academic.css";
import { Button } from "@/components/ui/button";
import { AuthContext } from "@/context/auth-context";
import {
  createAssignmentService,
  createQuizService,
  fetchAssignmentFileUrlService,
  fetchCourseAnalyticsService,
  fetchCourseAssignmentsService,
  fetchCourseQuizzesService,
  fetchQuizAttemptsService,
  gradeSubmissionService,
  releaseQuizResultsService,
  startQuizAttemptService,
  submitAssignmentService,
  submitQuizAttemptService,
  updateAssignmentService,
  updateQuizService,
  uploadAssignmentFileService,
} from "@/services";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

const errorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The request failed. Please try again.";
const newQuestion = () => ({
  type: "multiple_choice",
  prompt: "",
  options: ["", "", "", ""],
  correctOption: 0,
  points: 1,
});

function localDateTime(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function CourseAssessmentsPage() {
  const [writing, compose] = useState(false);
  function openEditor() {
    compose(true);
    requestAnimationFrame(() =>
      document.querySelector(".authoring form:not([hidden]) input")?.focus(),
    );
  }
  const [params] = useSearchParams();
  const { id, courseId: instructorCourseId } = useParams();
  const courseId = instructorCourseId || id;
  const { auth } = useContext(AuthContext);
  const isInstructor =
    ["instructor", "admin"].includes(auth?.user?.role) &&
    Boolean(instructorCourseId);
  const [assignments, setAssignments] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [assignmentForm, setAssignmentForm] = useState({
    title: "",
    instructions: "",
    dueAt: "",
    maxScore: 100,
    allowLate: false,
    allowResubmissions: false,
    maxAttempts: 2,
  });
  const [editingAssignmentId, setEditingAssignmentId] = useState("");
  const [quizForm, setQuizForm] = useState({
    title: "",
    instructions: "",
    timeLimitMinutes: 30,
    maxAttempts: 1,
    passPercent: 0,
    resultRelease: "immediate",
    dueAt: "",
    questions: [newQuestion()],
  });
  const [editingQuizId, setEditingQuizId] = useState("");
  const [studentContent, setStudentContent] = useState({});
  const [uploadedFiles, setUploadedFiles] = useState({});
  const [activeAttempts, setActiveAttempts] = useState({});
  const [answers, setAnswers] = useState({});
  const [quizResults, setQuizResults] = useState({});
  const [quizReviews, setQuizReviews] = useState({});
  const [section, setSection] = useState(
    params.get("tab") === "quizzes" ? "quizzes" : "assignments",
  );
  const [remainingSeconds, setRemainingSeconds] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [assignmentResponse, quizResponse, analyticsResponse] =
        await Promise.all([
          fetchCourseAssignmentsService(courseId),
          fetchCourseQuizzesService(courseId),
          isInstructor
            ? fetchCourseAnalyticsService(courseId)
            : Promise.resolve(null),
        ]);
      setAssignments(assignmentResponse.data || []);
      setQuizzes(quizResponse.data || []);
      setAnalytics(analyticsResponse?.data || null);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [courseId, isInstructor]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const active = Object.values(activeAttempts)[0];
    if (!active?.expiresAt) {
      setRemainingSeconds(null);
      return undefined;
    }
    const update = () =>
      setRemainingSeconds(
        Math.max(
          0,
          Math.ceil((new Date(active.expiresAt).getTime() - Date.now()) / 1000),
        ),
      );
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [activeAttempts]);

  const activeQuizId = useMemo(
    () => Object.keys(activeAttempts)[0],
    [activeAttempts],
  );

  async function saveAssignment(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      ...assignmentForm,
      maxScore: Number(assignmentForm.maxScore),
      maxAttempts: assignmentForm.allowResubmissions
        ? Number(assignmentForm.maxAttempts)
        : 1,
      dueAt: assignmentForm.dueAt
        ? new Date(assignmentForm.dueAt).toISOString()
        : null,
    };
    try {
      if (editingAssignmentId)
        await updateAssignmentService(editingAssignmentId, payload);
      else await createAssignmentService(courseId, payload);
      setAssignmentForm({
        title: "",
        instructions: "",
        dueAt: "",
        maxScore: 100,
        allowLate: false,
        allowResubmissions: false,
        maxAttempts: 2,
      });
      setEditingAssignmentId("");
      setNotice("Assignment saved.");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function saveQuiz(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...quizForm,
        timeLimitMinutes: Number(quizForm.timeLimitMinutes),
        maxAttempts: Number(quizForm.maxAttempts),
        passPercent: Number(quizForm.passPercent),
        dueAt: quizForm.dueAt ? new Date(quizForm.dueAt).toISOString() : null,
        questions: quizForm.questions.map((question) => ({
          ...question,
          points: Number(question.points),
          options:
            question.type === "true_false"
              ? ["True", "False"]
              : question.options,
        })),
      };
      if (editingQuizId) await updateQuizService(editingQuizId, payload);
      else await createQuizService(courseId, payload);
      setQuizForm({
        title: "",
        instructions: "",
        timeLimitMinutes: 30,
        maxAttempts: 1,
        passPercent: 0,
        resultRelease: "immediate",
        dueAt: "",
        questions: [newQuestion()],
      });
      setEditingQuizId("");
      setNotice("Quiz saved.");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  function editAssignment(assignment) {
    openEditor();
    setEditingAssignmentId(assignment._id);
    setAssignmentForm({
      title: assignment.title || "",
      instructions: assignment.instructions || "",
      dueAt: assignment.dueAt ? localDateTime(assignment.dueAt) : "",
      maxScore: assignment.maxScore || 100,
      allowLate: Boolean(assignment.allowLate),
      allowResubmissions: Boolean(assignment.allowResubmissions),
      maxAttempts: assignment.maxAttempts || 1,
    });
  }

  function editQuiz(quiz) {
    openEditor();
    setEditingQuizId(quiz._id);
    setQuizForm({
      title: quiz.title || "",
      instructions: quiz.instructions || "",
      timeLimitMinutes: quiz.timeLimitMinutes || 30,
      maxAttempts: quiz.maxAttempts || 1,
      passPercent: quiz.passPercent || 0,
      resultRelease: quiz.resultRelease || "immediate",
      dueAt: quiz.dueAt ? localDateTime(quiz.dueAt) : "",
      questions: (quiz.questions || []).map((question) => ({
        ...question,
        options: [...question.options],
      })),
    });
  }

  async function uploadFile(assignmentId, file, target) {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    setError("");
    setSaving(true);
    try {
      const response = await uploadAssignmentFileService(assignmentId, body);
      if (target === "student")
        setUploadedFiles((current) => ({
          ...current,
          [assignmentId]: response.data,
        }));
      setNotice(
        target === "instructor"
          ? "Private assignment resource uploaded."
          : "Private submission file uploaded.",
      );
      if (target === "instructor") await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function downloadFile(assignmentId, fileId) {
    try {
      const response = await fetchAssignmentFileUrlService(
        assignmentId,
        fileId,
      );
      window.open(response.data.url, "_blank", "noopener,noreferrer");
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function submitAssignment(assignmentId) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await submitAssignmentService(assignmentId, {
        content: studentContent[assignmentId] || "",
        fileId: uploadedFiles[assignmentId]?._id,
      });
      setUploadedFiles((current) => ({ ...current, [assignmentId]: null }));
      setStudentContent((current) => ({ ...current, [assignmentId]: "" }));
      setNotice("Submission saved.");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function gradeSubmission(submissionId, form) {
    setError("");
    try {
      await gradeSubmissionService(submissionId, {
        score: Number(form.get("score")),
        feedback: form.get("feedback"),
      });
      setNotice("Grade and feedback saved.");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function beginQuiz(quiz) {
    if (saving || activeQuizId) return;
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await startQuizAttemptService(quiz._id);
      setRemainingSeconds(null);
      setActiveAttempts({ [quiz._id]: response.data });
      setAnswers((current) => ({
        ...current,
        [quiz._id]: Array(quiz.questions.length).fill(null),
      }));
      setQuizResults((current) => ({ ...current, [quiz._id]: null }));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function finishQuiz(quiz) {
    const attempt = activeAttempts[quiz._id];
    const quizAnswers = answers[quiz._id] || [];
    if (
      !attempt ||
      quizAnswers.some((answer) => answer === null || answer === undefined)
    ) {
      setError("Answer every question before submitting.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await submitQuizAttemptService(
        quiz._id,
        attempt.attemptId,
        quizAnswers,
      );
      setQuizResults((current) => ({ ...current, [quiz._id]: response.data }));
      setActiveAttempts({});
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function loadQuizAttempts(quizId) {
    setError("");
    try {
      const response = await fetchQuizAttemptsService(quizId);
      setQuizReviews((current) => ({
        ...current,
        [quizId]: response.data || [],
      }));
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function releaseQuizResults(quizId) {
    setError("");
    try {
      await releaseQuizResultsService(quizId);
      setNotice("Quiz results are now visible to students.");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  if (loading)
    return (
      <main role="status" className="campus academic">
        <div className="campus-wrap">Loading assessments…</div>
      </main>
    );
  return (
    <main className="campus academic">
      <div className="campus-wrap">
        {!activeQuizId && (
          <>
            <Link
              className="back-link"
              to={isInstructor ? "/instructor" : "/course-progress/" + courseId}
            >
              <ArrowLeft />
              {isInstructor ? "Instructor dashboard" : "Back to course"}
            </Link>
            <header className="academic-banner">
              <div className="kicker">
                {isInstructor ? "Instructor workspace" : "Coursework"}
              </div>
              <h1>
                {isInstructor ? "Course assessments" : "Assignments & quizzes"}
              </h1>
            </header>
            <div className="switcher" role="group" aria-label="Coursework">
              <button
                disabled={saving}
                aria-pressed={section === "assignments"}
                onClick={() => {
                  setSection("assignments");
                  setNotice("");
                }}
              >
                <FileText />
                Assignments ({assignments.length})
              </button>
              <button
                disabled={saving}
                aria-pressed={section === "quizzes"}
                onClick={() => {
                  setSection("quizzes");
                  setNotice("");
                }}
              >
                <ListChecks />
                Quizzes ({quizzes.length})
              </button>
            </div>
          </>
        )}
        {error && (
          <div
            role="alert"
            className="rounded border border-red-300 bg-red-50 p-3 text-red-800"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="rounded border border-green-300 bg-green-50 p-3 text-green-800"
          >
            {notice}
          </div>
        )}

        {isInstructor && analytics && (
          <section className="rounded-lg border bg-white p-4">
            <h2 className="text-xl font-semibold">Course overview</h2>
            <p>
              {analytics.summary?.enrollmentCount ?? 0} enrolled ·{" "}
              {analytics.summary?.submissionCount ?? 0} submissions ·{" "}
              {analytics.summary?.quizAttemptCount ?? 0} quiz attempts
            </p>
          </section>
        )}

        {isInstructor && (
          <div className="authoring">
            <Button
              variant="outline"
              aria-expanded={writing}
              className="mb-4"
              onClick={() => (writing ? compose(false) : openEditor())}
            >
              {writing
                ? "Hide editor"
                : section === "assignments"
                  ? editingAssignmentId
                    ? "Edit assignment"
                    : "Create assignment"
                  : editingQuizId
                    ? "Edit quiz"
                    : "Create quiz"}
            </Button>
            <form
              hidden={!writing || section !== "assignments"}
              onSubmit={saveAssignment}
              className="space-y-3 rounded-lg border bg-white p-4"
            >
              <h2 className="text-xl font-semibold">
                {editingAssignmentId ? "Edit assignment" : "Create assignment"}
              </h2>
              <label className="block">
                Title
                <input
                  className="mt-1 w-full rounded border p-2"
                  required
                  maxLength={160}
                  value={assignmentForm.title}
                  onChange={(event) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      title: event.target.value,
                    })
                  }
                />
              </label>
              <label className="block">
                Instructions
                <textarea
                  className="mt-1 w-full rounded border p-2"
                  rows="3"
                  maxLength={20000}
                  value={assignmentForm.instructions}
                  onChange={(event) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      instructions: event.target.value,
                    })
                  }
                />
              </label>
              <label className="block">
                Deadline
                <input
                  className="mt-1 w-full rounded border p-2"
                  type="datetime-local"
                  value={assignmentForm.dueAt}
                  onChange={(event) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      dueAt: event.target.value,
                    })
                  }
                />
              </label>
              <label className="block">
                Maximum score
                <input
                  className="mt-1 w-full rounded border p-2"
                  type="number"
                  min="1"
                  max="100000"
                  required
                  value={assignmentForm.maxScore}
                  onChange={(event) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      maxScore: event.target.value,
                    })
                  }
                />
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={assignmentForm.allowLate}
                  onChange={(event) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      allowLate: event.target.checked,
                    })
                  }
                />
                Accept late work
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={assignmentForm.allowResubmissions}
                  onChange={(event) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      allowResubmissions: event.target.checked,
                    })
                  }
                />
                Allow resubmissions
              </label>
              {assignmentForm.allowResubmissions && (
                <label className="block">
                  Maximum attempts
                  <input
                    className="mt-1 w-full rounded border p-2"
                    type="number"
                    min="2"
                    max="20"
                    value={assignmentForm.maxAttempts}
                    onChange={(event) =>
                      setAssignmentForm({
                        ...assignmentForm,
                        maxAttempts: event.target.value,
                      })
                    }
                  />
                </label>
              )}
              <Button disabled={saving}>
                {saving
                  ? "Saving…"
                  : editingAssignmentId
                    ? "Save changes"
                    : "Create assignment"}
              </Button>
              {editingAssignmentId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingAssignmentId("")}
                >
                  Cancel
                </Button>
              )}
            </form>

            <form
              hidden={!writing || section !== "quizzes"}
              onSubmit={saveQuiz}
              className="space-y-3 rounded-lg border bg-white p-4"
            >
              <h2 className="text-xl font-semibold">
                {editingQuizId ? "Edit quiz" : "Create quiz"}
              </h2>
              <label className="block">
                Title
                <input
                  className="mt-1 w-full rounded border p-2"
                  required
                  maxLength={160}
                  value={quizForm.title}
                  onChange={(event) =>
                    setQuizForm({ ...quizForm, title: event.target.value })
                  }
                />
              </label>
              <label className="block">
                Instructions
                <textarea
                  className="mt-1 w-full rounded border p-2"
                  rows="2"
                  value={quizForm.instructions}
                  onChange={(event) =>
                    setQuizForm({
                      ...quizForm,
                      instructions: event.target.value,
                    })
                  }
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  Time limit (minutes)
                  <input
                    className="mt-1 w-full rounded border p-2"
                    type="number"
                    min="1"
                    max="480"
                    value={quizForm.timeLimitMinutes}
                    onChange={(event) =>
                      setQuizForm({
                        ...quizForm,
                        timeLimitMinutes: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Maximum attempts
                  <input
                    className="mt-1 w-full rounded border p-2"
                    type="number"
                    min="1"
                    max="20"
                    value={quizForm.maxAttempts}
                    onChange={(event) =>
                      setQuizForm({
                        ...quizForm,
                        maxAttempts: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Pass percentage
                  <input
                    className="mt-1 w-full rounded border p-2"
                    type="number"
                    min="0"
                    max="100"
                    value={quizForm.passPercent}
                    onChange={(event) =>
                      setQuizForm({
                        ...quizForm,
                        passPercent: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Result release
                  <select
                    className="mt-1 w-full rounded border p-2"
                    value={quizForm.resultRelease}
                    onChange={(event) =>
                      setQuizForm({
                        ...quizForm,
                        resultRelease: event.target.value,
                      })
                    }
                  >
                    <option value="immediate">Immediately</option>
                    <option value="after_due">After deadline</option>
                    <option value="instructor">Instructor release</option>
                  </select>
                </label>
              </div>
              <label className="block">
                Deadline
                <input
                  className="mt-1 w-full rounded border p-2"
                  type="datetime-local"
                  value={quizForm.dueAt}
                  onChange={(event) =>
                    setQuizForm({ ...quizForm, dueAt: event.target.value })
                  }
                />
              </label>
              {quizForm.questions.map((question, index) => (
                <fieldset
                  key={index}
                  className="min-w-0 space-y-2 rounded border p-3"
                >
                  <legend>Question {index + 1}</legend>
                  <input
                    className="w-full rounded border p-2"
                    placeholder="Question"
                    required
                    value={question.prompt}
                    onChange={(event) =>
                      setQuizForm({
                        ...quizForm,
                        questions: quizForm.questions.map((item, i) =>
                          i === index
                            ? { ...item, prompt: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                  <select
                    className="w-full rounded border p-2"
                    value={question.type}
                    onChange={(event) =>
                      setQuizForm({
                        ...quizForm,
                        questions: quizForm.questions.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                type: event.target.value,
                                options:
                                  event.target.value === "true_false"
                                    ? ["True", "False"]
                                    : ["", "", "", ""],
                                correctOption: 0,
                              }
                            : item,
                        ),
                      })
                    }
                  >
                    <option value="multiple_choice">Multiple choice</option>
                    <option value="true_false">True / False</option>
                  </select>
                  {question.options.map((option, optionIndex) =>
                    question.type === "multiple_choice" ? (
                      <div key={optionIndex} className="flex gap-2">
                        <input
                          className="min-w-0 flex-1 rounded border p-2"
                          required
                          placeholder={`Option ${optionIndex + 1}`}
                          value={option}
                          onChange={(event) =>
                            setQuizForm({
                              ...quizForm,
                              questions: quizForm.questions.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      options: item.options.map((value, j) =>
                                        j === optionIndex
                                          ? event.target.value
                                          : value,
                                      ),
                                    }
                                  : item,
                              ),
                            })
                          }
                        />
                        <label className="flex shrink-0 items-center gap-1">
                          <input
                            type="radio"
                            name={`correct-${index}`}
                            checked={question.correctOption === optionIndex}
                            onChange={() =>
                              setQuizForm({
                                ...quizForm,
                                questions: quizForm.questions.map((item, i) =>
                                  i === index
                                    ? { ...item, correctOption: optionIndex }
                                    : item,
                                ),
                              })
                            }
                          />
                          Correct
                        </label>
                      </div>
                    ) : (
                      <label key={optionIndex} className="flex gap-2">
                        <input
                          type="radio"
                          name={`correct-${index}`}
                          checked={question.correctOption === optionIndex}
                          onChange={() =>
                            setQuizForm({
                              ...quizForm,
                              questions: quizForm.questions.map((item, i) =>
                                i === index
                                  ? { ...item, correctOption: optionIndex }
                                  : item,
                              ),
                            })
                          }
                        />
                        {option}
                      </label>
                    ),
                  )}
                  <label>
                    Points
                    <input
                      className="ml-2 w-24 rounded border p-2"
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={question.points}
                      onChange={(event) =>
                        setQuizForm({
                          ...quizForm,
                          questions: quizForm.questions.map((item, i) =>
                            i === index
                              ? { ...item, points: event.target.value }
                              : item,
                          ),
                        })
                      }
                    />
                  </label>
                  {quizForm.questions.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setQuizForm({
                          ...quizForm,
                          questions: quizForm.questions.filter(
                            (_, i) => i !== index,
                          ),
                        })
                      }
                    >
                      Remove question
                    </Button>
                  )}
                </fieldset>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setQuizForm({
                    ...quizForm,
                    questions: [...quizForm.questions, newQuestion()],
                  })
                }
              >
                Add question
              </Button>
              <div>
                <Button disabled={saving}>
                  {saving
                    ? "Saving…"
                    : editingQuizId
                      ? "Save quiz"
                      : "Create quiz"}
                </Button>
                {editingQuizId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditingQuizId("")}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </div>
        )}
        {section === "assignments" && (
          <section className="work-list">
            {" "}
            {assignments.length === 0 && (
              <p className="rounded border p-4">
                No assignments have been added to this course yet.
              </p>
            )}
            {assignments.map((assignment) => {
              const mySubmissions = assignment.mySubmissions || [];
              const latestSubmission = mySubmissions[0];
              return (
                <article
                  key={assignment._id}
                  className="space-y-3 rounded-lg border bg-white p-4"
                >
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">
                        {assignment.title}
                      </h3>
                      <p className="whitespace-pre-wrap">
                        {assignment.instructions}
                      </p>
                      <p className="text-sm">
                        Due:{" "}
                        {assignment.dueAt
                          ? new Date(assignment.dueAt).toLocaleString()
                          : "No deadline"}{" "}
                        · Max score: {assignment.maxScore}
                      </p>
                    </div>
                    {isInstructor && (
                      <Button
                        variant="outline"
                        onClick={() => editAssignment(assignment)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                  {assignment.resources?.length > 0 && (
                    <div>
                      <h4 className="font-medium">Resources</h4>
                      {assignment.resources.map((file) => (
                        <Button
                          key={file._id}
                          variant="link"
                          onClick={() => downloadFile(assignment._id, file._id)}
                        >
                          {file.originalName}
                        </Button>
                      ))}
                    </div>
                  )}
                  {isInstructor ? (
                    <div className="space-y-3 border-t pt-3">
                      <label className="block">
                        Add private resource
                        <input
                          className="mt-1 block"
                          type="file"
                          accept=".pdf,.doc,.docx,.txt,.csv"
                          onChange={(event) =>
                            uploadFile(
                              assignment._id,
                              event.target.files?.[0],
                              "instructor",
                            )
                          }
                        />
                      </label>
                      {(assignment.submissions || []).map((submission) => (
                        <form
                          key={submission._id}
                          onSubmit={(event) => {
                            event.preventDefault();
                            gradeSubmission(
                              submission._id,
                              new FormData(event.currentTarget),
                            );
                          }}
                          className="grid gap-2 rounded border p-3 md:grid-cols-[1fr_120px_1fr_auto]"
                        >
                          <div>
                            <strong>
                              {submission.studentId?.userName ||
                                submission.studentId?.userEmail}
                            </strong>{" "}
                            · Attempt {submission.attemptNumber}
                            <p>
                              {new Date(
                                submission.submittedAt,
                              ).toLocaleString()}
                            </p>
                            <p className="whitespace-pre-wrap">
                              {submission.content}
                            </p>
                            {submission.fileId && (
                              <Button
                                type="button"
                                variant="link"
                                onClick={() =>
                                  downloadFile(
                                    assignment._id,
                                    submission.fileId,
                                  )
                                }
                              >
                                Download submission
                              </Button>
                            )}
                          </div>
                          <label>
                            Score
                            <input
                              className="mt-1 w-full rounded border p-2"
                              name="score"
                              type="number"
                              min="0"
                              max={assignment.maxScore}
                              step="any"
                              required
                              defaultValue={submission.score ?? ""}
                            />
                          </label>
                          <label>
                            Feedback
                            <textarea
                              className="mt-1 w-full rounded border p-2"
                              name="feedback"
                              defaultValue={submission.feedback || ""}
                              maxLength={10000}
                            />
                          </label>
                          <Button type="submit">Save grade</Button>
                        </form>
                      ))}
                      {(assignment.submissions || []).length === 0 && (
                        <p>No submissions yet.</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 border-t pt-3">
                      {mySubmissions.map((submission) => (
                        <div
                          key={submission._id}
                          className="rounded border p-3"
                        >
                          <p>
                            Attempt {submission.attemptNumber} ·{" "}
                            {new Date(submission.submittedAt).toLocaleString()}
                          </p>
                          <p>
                            Status:{" "}
                            {submission.gradedAt
                              ? `Graded ${submission.score}/${assignment.maxScore}`
                              : "Submitted, awaiting grading"}
                          </p>
                          {submission.feedback && (
                            <p>Feedback: {submission.feedback}</p>
                          )}
                        </div>
                      ))}
                      {(!assignment.dueAt ||
                        new Date(assignment.dueAt) > new Date() ||
                        assignment.allowLate) &&
                        mySubmissions.length <
                          (assignment.allowResubmissions
                            ? assignment.maxAttempts
                            : 1) && (
                          <div className="space-y-2">
                            <label className="block">
                              Your response
                              <textarea
                                className="mt-1 w-full rounded border p-2"
                                rows="4"
                                maxLength={50000}
                                value={studentContent[assignment._id] || ""}
                                onChange={(event) =>
                                  setStudentContent({
                                    ...studentContent,
                                    [assignment._id]: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label className="block">
                              Attach a file (optional)
                              <input
                                disabled={saving}
                                className="mt-1 block"
                                type="file"
                                accept=".pdf,.doc,.docx,.txt,.csv"
                                onChange={(event) =>
                                  uploadFile(
                                    assignment._id,
                                    event.target.files?.[0],
                                    "student",
                                  )
                                }
                              />
                            </label>
                            {uploadedFiles[assignment._id] && (
                              <p>
                                Attached:{" "}
                                {uploadedFiles[assignment._id].originalName}
                              </p>
                            )}
                            <Button
                              disabled={
                                saving ||
                                (!studentContent[assignment._id]?.trim() &&
                                  !uploadedFiles[assignment._id])
                              }
                              onClick={() => submitAssignment(assignment._id)}
                            >
                              {saving
                                ? "Submitting…"
                                : latestSubmission
                                  ? "Resubmit assignment"
                                  : "Submit assignment"}
                            </Button>
                          </div>
                        )}
                      {assignment.dueAt &&
                        new Date(assignment.dueAt) <= new Date() &&
                        !assignment.allowLate && (
                          <p>Deadline passed. Submissions are closed.</p>
                        )}
                      {mySubmissions.length >=
                        (assignment.allowResubmissions
                          ? assignment.maxAttempts
                          : 1) && <p>Submission attempt limit reached.</p>}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
        {section === "quizzes" && (
          <section className="work-list">
            {" "}
            {quizzes.length === 0 && (
              <p className="rounded border p-4">
                No quizzes have been added to this course yet.
              </p>
            )}
            {quizzes.map((quiz) => {
              const active = activeAttempts[quiz._id];
              const result = quizResults[quiz._id];
              const attempts = quiz.myAttempts || [];

              if (activeQuizId && !active) return null;
              const closed = quiz.dueAt && new Date(quiz.dueAt) <= new Date();
              const ongoing = attempts.find(
                (a) =>
                  a.status === "in_progress" &&
                  Date.now() <
                    new Date(a.startedAt).getTime() +
                      quiz.timeLimitMinutes * 60000,
              );
              return (
                <article
                  key={quiz._id}
                  className="space-y-3 rounded-lg border bg-white p-4"
                >
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">{quiz.title}</h3>
                      <p>{quiz.instructions}</p>
                      <p className="text-sm">
                        {quiz.questions?.length} questions ·{" "}
                        {quiz.timeLimitMinutes} minutes · {quiz.maxAttempts}{" "}
                        attempt(s)
                      </p>
                    </div>
                    {isInstructor && (
                      <Button variant="outline" onClick={() => editQuiz(quiz)}>
                        Edit
                      </Button>
                    )}
                  </div>
                  {isInstructor ? (
                    <div>
                      <p>
                        Result policy: {quiz.resultRelease}. Student attempts
                        are recorded on submit.
                      </p>
                      {quiz.resultRelease === "instructor" &&
                        !quiz.resultsReleasedAt && (
                          <Button onClick={() => releaseQuizResults(quiz._id)}>
                            Release results
                          </Button>
                        )}
                      <Button
                        variant="outline"
                        onClick={() => loadQuizAttempts(quiz._id)}
                      >
                        Review attempts
                      </Button>
                      {quizReviews[quiz._id]?.map((attempt) => (
                        <div
                          key={attempt._id}
                          className="mt-2 rounded border p-3"
                        >
                          <strong>
                            {attempt.studentId?.userName ||
                              attempt.studentId?.userEmail}
                          </strong>
                          <p>
                            Attempt {attempt.attemptNumber} · {attempt.status} ·{" "}
                            {attempt.score ?? "—"}/{attempt.maxScore ?? "—"}
                          </p>
                          {attempt.submittedAt && (
                            <p>
                              Submitted{" "}
                              {new Date(attempt.submittedAt).toLocaleString()}
                            </p>
                          )}
                          {attempt.answers?.length > 0 && (
                            <p>
                              Answers (option indexes):{" "}
                              {attempt.answers.join(", ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {!active && (
                        <>
                          {quiz.dueAt && (
                            <p>Due {new Date(quiz.dueAt).toLocaleString()}</p>
                          )}
                          {quiz.passPercent > 0 && (
                            <p>Passing score: {quiz.passPercent}%</p>
                          )}
                          {attempts
                            .filter(
                              (a) =>
                                a.status !== "in_progress" &&
                                a.attemptNumber !== result?.attemptNumber,
                            )
                            .map((a) => (
                              <p key={a.attemptNumber}>
                                Attempt {a.attemptNumber} ·{" "}
                                {a.status === "expired"
                                  ? "Expired"
                                  : a.score == null
                                    ? "Awaiting results"
                                    : a.score + " / " + a.maxScore}
                              </p>
                            ))}
                          {result && (
                            <p role="status">
                              {result.resultReleased
                                ? `Result: ${result.score}/${result.maxScore}${result.passed === undefined ? "" : result.passed ? " — Passed" : " — Not passed"}`
                                : "Submitted. Your result will be released according to the quiz policy."}
                            </p>
                          )}

                          {closed ? (
                            <p>This quiz is closed.</p>
                          ) : ongoing || attempts.length < quiz.maxAttempts ? (
                            <>
                              <p className="hint">
                                {ongoing
                                  ? "Your timer is still running."
                                  : "The timer starts when you begin."}{" "}
                                Answers are submitted only when you select
                                Submit quiz. Keep this page open.
                              </p>
                              <button
                                className="primary"
                                disabled={saving}
                                onClick={() => beginQuiz(quiz)}
                              >
                                {ongoing ? "Resume quiz" : "Start quiz"}
                              </button>
                            </>
                          ) : (
                            <p>No attempts remaining.</p>
                          )}
                        </>
                      )}
                      {active && (
                        <QuizPanel
                          quiz={quiz}
                          seconds={remainingSeconds}
                          attempt={active}
                          answers={answers[quiz._id]}
                          saving={saving}
                          submit={() => finishQuiz(quiz)}
                          expire={() => {
                            setActiveAttempts({});
                            refresh();
                          }}
                          choose={(i, v) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [quiz._id]: prev[quiz._id].map((a, j) =>
                                j === i ? v : a,
                              ),
                            }))
                          }
                        />
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
export default CourseAssessmentsPage;
