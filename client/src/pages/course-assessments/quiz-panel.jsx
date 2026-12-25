import { useEffect, useState, useRef } from "react";
import { Clock, Check, ArrowRight, ArrowLeft } from "lucide-react";

export default function QuizPanel({
  quiz,
  seconds,
  answers,
  choose,
  submit,
  saving,
  attempt,
  expire,
}) {
  const [step, setStep] = useState(0);
  const title = useRef(null);
  const count = answers.filter(Number.isInteger).length;
  const question = quiz.questions[step];
  const total = answers.length;
  useEffect(() => {
    title.current?.focus();
  }, [step]);
  const expired = seconds === 0;
  return (
    <div className="quiz-panel">
      <div className="test-progress">
        <div className="spread">
          <strong>
            Attempt {attempt.attemptNumber} · {count} of {total} answered
          </strong>
          <span role="timer" aria-label="Time remaining">
            <Clock />
            {seconds == null
              ? "…"
              : Math.floor(seconds / 60) +
                ":" +
                String(seconds % 60).padStart(2, "0")}
          </span>
        </div>
        <progress aria-label="Questions answered" value={count} max={total} />
      </div>
      {expired ? (
        <div role="alert">
          Time is up. This attempt is closed.{" "}
          <button onClick={expire}>Return to quizzes</button>
        </div>
      ) : (
        <>
          <div
            className="question-map"
            role="group"
            aria-label="Jump to question"
          >
            {answers.map((answer, i) => (
              <button
                disabled={saving}
                key={i}
                aria-label={
                  "Question " +
                  (i + 1) +
                  (Number.isInteger(answer) ? ", answered" : ", unanswered")
                }
                aria-current={step === i ? "step" : undefined}
                data-answered={Number.isInteger(answer)}
                onClick={() => setStep(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          {question ? (
            <fieldset disabled={saving} key={step}>
              <legend tabIndex={-1} ref={title}>
                <small>
                  Question {step + 1} of {total}
                </small>
                {question.prompt}
              </legend>
              {question.options.map((option, i) => (
                <label key={i}>
                  <input
                    type="radio"
                    name={"answer-" + step}
                    checked={answers[step] === i}
                    onChange={() => choose(step, i)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <div>
              <h2 tabIndex={-1} ref={title}>
                Review your answers
              </h2>
              <p>
                {total === count
                  ? "All questions answered. You can still change your choices before submitting."
                  : "Answer the remaining questions before submitting."}
              </p>
              {answers.map((a, i) => (
                <button
                  className="review-row"
                  key={i}
                  disabled={saving}
                  onClick={() => setStep(i)}
                >
                  <span>
                    {i + 1}. {quiz.questions[i].prompt}
                  </span>
                  <strong>
                    {quiz.questions[i].options[a] ?? "Unanswered"}
                  </strong>
                </button>
              ))}
            </div>
          )}
          <div className="spread actions">
            <button
              disabled={saving || !step}
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft />
              Previous
            </button>
            {question ? (
              <button
                className="primary"
                disabled={saving}
                onClick={() => setStep(step + 1)}
              >
                {step === total - 1 ? "Review answers" : "Next question"}
                <ArrowRight />
              </button>
            ) : (
              <button
                className="primary"
                disabled={saving || count !== total || seconds == null}
                onClick={submit}
              >
                <Check />
                {saving ? "Submitting…" : "Submit quiz"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
