import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileText,
  List,
  PanelRight,
  PlayCircle,
  X,
  Sparkles,
} from "lucide-react";
import AiAssistantPanel from "@/components/ai/ai-assistant-panel";
import {
  getCurrentCourseProgressService,
  markLectureAsViewedService,
  resetCourseProgressService,
} from "@/services";
import "../student-courses/learning.css";

export default function CourseProgress() {
  const { id } = useParams();
  return <Player key={id} id={id} />;
}
function duration(n) {
  if (!n) return "";
  return Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
}
function Player({ id }) {
  const [data, setData] = useState(null);
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState({});
  const [chatOpened, setChatOpened] = useState(false);
  const [wide, setWide] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [pending, setPending] = useState(0);
  const [unsaved, setUnsaved] = useState({});
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(false);
  const drawer = useRef(null);
  const assistant = useRef(null);
  const reset = useRef(null);
  const video = useRef(null);
  const heading = useRef(null);
  const chain = useRef(Promise.resolve());
  const last = useRef(0);
  const speed = useRef(1);
  useEffect(() => {
    let live = true;
    setFailed(false);
    getCurrentCourseProgressService(id)
      .then((r) => {
        if (!r.success) throw new Error();
        if (!live) return;
        const d = r.data,
          lessons = d.courseDetails?.curriculum || [];
        const saved = Object.fromEntries(
          (d.lessonProgress || []).map((p) => [p.lessonId, p]),
        );
        const recent = [...(d.lessonProgress || [])]
          .reverse()
          .find(
            (p) =>
              !p.completed &&
              p.positionSeconds > 0 &&
              lessons.some((l) => l._id === p.lessonId),
          );
        const first = lessons.findIndex((l) =>
          recent ? l._id === recent.lessonId : !saved[l._id]?.completed,
        );
        setIndex(Math.max(0, first));
        setRecords(saved);
        setData(d);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [id, attempt]);

  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden) video.current?.pause();
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () =>
      document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, []);

  const course = data?.courseDetails;
  const lessons = course?.curriculum || [];
  const lesson = lessons[index];
  const record = records[lesson?._id];
  const done = lessons.filter((l) => records[l._id]?.completed).length;
  const complete = lessons.length > 0 && done === lessons.length;
  const assessments = "/course/" + id + "/assessments";
  function save(key, progress) {
    setPending((n) => n + 1);
    chain.current = chain.current.then(async () => {
      try {
        const r = await markLectureAsViewedService(id, key, progress);
        if (!r.success || !r.data?.lessonProgress) throw new Error();
        setRecords((prev) => ({ ...prev, [key]: r.data.lessonProgress }));
        setUnsaved((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      } catch {
        setUnsaved((prev) => ({ ...prev, [key]: progress }));
      } finally {
        setPending((n) => n - 1);
      }
    });
  }
  function checkpoint(element, ended = false) {
    if (
      !element ||
      record?.completed ||
      !element.currentTime ||
      !Number.isFinite(element.duration)
    )
      return;
    if (!ended && last.current === element.currentTime) return;
    last.current = element.currentTime;
    save(lesson._id, {
      positionSeconds: element.currentTime,
      durationSeconds: element.duration,
      completed: ended,
    });
  }
  function choose(i) {
    if (i === index) {
      drawer.current.close();
      return;
    }
    checkpoint(video.current);
    last.current = 0;
    drawer.current.close();
    setMediaFailed(false);
    setIndex(i);
    heading.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  async function restart() {
    setResetting(true);
    setResetError(false);
    try {
      await chain.current;
      const r = await resetCourseProgressService(id);
      if (!r.success) throw new Error();
      reset.current.close();
      setData(null);
      setRecords({});
      setUnsaved({});
      last.current = 0;
      setMediaFailed(false);
      retry((n) => n + 1);
    } catch {
      setResetError(true);
    } finally {
      setResetting(false);
    }
  }
  const back = (
    <Link
      className="return-link"
      to="/student-courses"
      onClick={() => checkpoint(video.current)}
    >
      <ArrowLeft /> My courses
    </Link>
  );
  if (!data?.isPurchased || !lesson)
    return (
      <main className="campus library">
        <div className="campus-wrap">
          {back}
          {failed ? (
            <div role="alert">
              We couldn’t load this course.{" "}
              <button onClick={() => retry((n) => n + 1)}>Try again</button>
            </div>
          ) : !data ? (
            <p role="status">Loading lesson…</p>
          ) : !data.isPurchased ? (
            <Link to={"/course/details/" + id}>
              View course and enrollment options
            </Link>
          ) : (
            <p>No lessons have been published yet.</p>
          )}
        </div>
      </main>
    );

  const modules = [];
  for (const [i, l] of lessons.entries()) {
    const title = l.moduleTitle || "Lessons";
    if (modules.at(-1)?.title !== title) modules.push({ title, items: [] });
    modules.at(-1).items.push(i);
  }
  const outline = (
    <div className="outline">
      <h2>Course content</h2>
      <div className="spread">
        <span>
          {done} of {lessons.length} complete
        </span>
        <strong>{Math.round((done / lessons.length) * 100)}%</strong>
      </div>
      <progress
        value={done}
        max={lessons.length}
        aria-label="Course progress"
      />
      {modules.map(({ title, items }, m) => (
        <details
          key={m + "-" + items.includes(index)}
          open={items.includes(index) || modules.length < 4}
        >
          <summary>{title}</summary>
          {items.map((i) => {
            const l = lessons[i];
            return (
              <button
                key={l._id}
                aria-current={i === index ? "step" : undefined}
                onClick={() => choose(i)}
              >
                {records[l._id]?.completed ? (
                  <CheckCircle aria-label="Completed" />
                ) : i === index ? (
                  <PlayCircle />
                ) : (
                  <Circle />
                )}
                <span>{l.title}</span>
                <small>
                  {l.type === "text" ? "Read" : duration(l.durationSeconds)}
                </small>
              </button>
            );
          })}
        </details>
      ))}
    </div>
  );
  return (
    <main className="campus study">
      <header>
        <div>
          {back}
          <span>{course.title}</span>
          <button
            className="desktop-outline"
            aria-pressed={!wide}
            onClick={() => setWide(!wide)}
          >
            <PanelRight />
            {wide ? "Show" : "Hide"} outline
          </button>
          <button
            className="mobile-outline"
            onClick={() => {
              video.current?.pause();
              drawer.current.showModal();
              drawer.current
                .querySelector("[aria-current]")
                ?.scrollIntoView({ block: "nearest" });
            }}
          >
            <List /> Lessons
          </button>
        </div>
      </header>
      <div className={"workspace" + (wide ? " focused" : "")}>
        <article>
          <div className="lesson-count">
            Lesson {index + 1} of {lessons.length}{" "}
            {lesson.moduleTitle && " · " + lesson.moduleTitle}
          </div>
          <h1 tabIndex={-1} ref={heading}>
            {lesson.title}
          </h1>
          {lesson.type !== "text" && lesson.videoUrl ? (
            <>
              <video
                key={lesson._id}
                aria-label={lesson.title}
                src={lesson.videoUrl}
                ref={video}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={({ currentTarget: v }) => {
                  const t = record?.completed
                    ? 0
                    : record?.positionSeconds || 0;
                  if (t > 0 && t < v.duration) v.currentTime = t;
                  last.current = t;
                  v.playbackRate = speed.current;
                }}
                onRateChange={(e) => {
                  speed.current = e.currentTarget.playbackRate;
                }}
                onTimeUpdate={({ currentTarget: v }) => {
                  if (!v.paused && Math.abs(v.currentTime - last.current) >= 15)
                    checkpoint(v);
                }}
                onPause={(e) => checkpoint(e.currentTarget)}
                onEnded={(e) => checkpoint(e.currentTarget, true)}
                onError={() => setMediaFailed(true)}
              />
              {mediaFailed && (
                <p role="alert">
                  Video unavailable.{" "}
                  <button
                    onClick={() => {
                      setMediaFailed(false);
                      video.current.load();
                    }}
                  >
                    Retry video
                  </button>
                </p>
              )}
            </>
          ) : !lesson.content && !lesson.resources?.length ? (
            <p>Lesson material isn’t available yet.</p>
          ) : null}
          {lesson.content && <div className="reading">{lesson.content}</div>}
          {lesson.resources
            ?.filter((r) => /^https?:\/\//i.test(r.url))
            .map((r) => (
              <a
                className="resource"
                key={r._id || r.url}
                href={r.url}
                target="_blank"
                rel="noreferrer"
              >
                <FileText />
                {r.title || "Lesson resource"}
              </a>
            ))}
          <div className="controls">
            <button disabled={!index} onClick={() => choose(index - 1)}>
              <ChevronLeft />
              Previous
            </button>
            {record?.completed ? (
              <span className="done">
                <Check />
                Completed
              </span>
            ) : lesson.videoUrl && lesson.type !== "text" ? (
              <small>
                {pending
                  ? "Saving…"
                  : !unsaved[lesson._id] && record?.positionSeconds
                    ? "Progress saved"
                    : ""}
              </small>
            ) : lesson.content || lesson.resources?.length ? (
              <button
                disabled={!!pending}
                onClick={() => save(lesson._id, { completed: true })}
              >
                <Check />
                Mark complete
              </button>
            ) : null}
            {index + 1 < lessons.length ? (
              <button className="next" onClick={() => choose(index + 1)}>
                Next lesson
                <ChevronRight />
              </button>
            ) : (
              <Link
                className="next"
                to={assessments}
                onClick={() => checkpoint(video.current)}
              >
                Assessments
              </Link>
            )}
          </div>
          {Object.keys(unsaved).length > 0 && (
            <div role="alert">
              Progress couldn’t be saved.{" "}
              <button
                disabled={!!pending}
                onClick={() =>
                  Object.entries(unsaved).forEach(([key, value]) =>
                    save(key, value),
                  )
                }
              >
                Retry save
              </button>
            </div>
          )}
          {complete && (
            <div className="finished" role="status">
              All lessons complete.{" "}
              <Link to="/certificates">View certificates</Link>{" "}
              <button onClick={() => reset.current.showModal()}>
                Reset progress
              </button>
            </div>
          )}
          <div className="tools-row">
            <Link to={assessments} onClick={() => checkpoint(video.current)}>
              <FileText />
              Assignments & quizzes
            </Link>
            <button
              onClick={() => {
                video.current?.pause();
                setChatOpened(true);
                assistant.current.showModal();
              }}
            >
              <Sparkles />
              AI assistant
            </button>
          </div>
          <section className="about">
            <h2>About this course</h2>
            <p>{course.description || course.subtitle}</p>
            <Link
              to={"/course/details/" + id}
              onClick={() => checkpoint(video.current)}
            >
              Course details & discussion
            </Link>
          </section>
        </article>
        {!wide && <aside>{outline}</aside>}
      </div>
      <dialog
        className="lesson-drawer"
        ref={drawer}
        aria-label="Course content"
      >
        <button
          aria-label="Close lessons"
          onClick={() => drawer.current.close()}
        >
          <X />
        </button>
        {outline}
      </dialog>
      <dialog className="study-chat" ref={assistant} aria-label="AI assistant">
        <button
          aria-label="Close assistant"
          onClick={() => assistant.current.close()}
        >
          <X />
        </button>
        {chatOpened && <AiAssistantPanel courseId={id} lessonId={lesson._id} />}
      </dialog>
      <dialog ref={reset} aria-label="Reset progress">
        <h2>Reset course progress?</h2>
        <p>
          This clears completed lessons and saved video positions. To review a
          lesson without losing progress, select it in the outline.
        </p>
        {resetError && <p role="alert">Couldn’t reset progress. Try again.</p>}
        <div className="spread">
          <button disabled={resetting} onClick={() => reset.current.close()}>
            Cancel
          </button>
          <button disabled={resetting} onClick={restart}>
            Reset progress
          </button>
        </div>
      </dialog>
    </main>
  );
}
