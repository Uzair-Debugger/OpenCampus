import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  PlayCircle,
  BookOpen,
  Globe,
  BarChart3,
  X,
} from "lucide-react";
import { AuthContext } from "@/context/auth-context";
import {
  fetchStudentViewCourseDetailsService,
  checkCoursePurchaseInfoService,
  createPaymentService,
  enrollInFreeCourseService,
} from "@/services";
import { label, price, cover } from "../courses/course-info";
import Community from "./community";
import "../courses/discovery.css";

export default function CourseDetails() {
  const { id } = useParams();
  return <Details key={id} />;
}

function Details() {
  const { id } = useParams();
  const location = useLocation();
  const { auth } = useContext(AuthContext);
  const [course, setCourse] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [enrolled, setEnrolled] = useState(false);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef(null);
  const current = useRef(false);
  const back = location.state?.catalog || "/courses";
  const cancelled =
    new URLSearchParams(location.search).get("payment") === "cancelled";
  useEffect(() => {
    window.scrollTo(0, 0);
    let live = true;
    current.current = true;
    setFailed(false);
    Promise.all([
      fetchStudentViewCourseDetailsService(id),
      checkCoursePurchaseInfoService(id),
    ])
      .then(([details, access]) => {
        if (
          !details.success ||
          !details.data ||
          !access.success ||
          typeof access.data !== "boolean"
        )
          throw new Error();
        if (live) {
          setCourse(details.data);
          setEnrolled(access.data);
        }
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      current.current = false;
    };
  }, [id, attempt]);
  function open(content) {
    setError("");
    setModal(content);
    dialog.current.showModal();
  }
  if (!course)
    return (
      <main className="campus discovery">
        <div className="campus-wrap">
          {failed ? (
            <div role="alert">
              <h2>Course unavailable</h2>
              <p>We couldn’t load this course or verify your access.</p>
              <button
                className="pine-action"
                onClick={() => retry((n) => n + 1)}
              >
                Try again
              </button>{" "}
              <Link to={back}>Explore courses</Link>
            </div>
          ) : (
            <p role="status">Loading course…</p>
          )}
        </div>
      </main>
    );
  const lessons = course.curriculum || [];
  const previewable = (l) => l.freePreview && (l.videoUrl || l.content);
  const preview = lessons.find(previewable);
  const objectives = String(course.objectives || "")
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);
  const free = Number(course.pricing) === 0;
  const amount = price(course.pricing);
  const student = auth.user?.role === "student";
  async function enroll() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await (free
        ? enrollInFreeCourseService(id)
        : createPaymentService({ courseId: id }));
      if (!current.current) return;
      if (!r.success) throw new Error();
      if (free) {
        if (!["active", "completed"].includes(r.data?.status))
          throw new Error();
        setEnrolled(true);
        setModal("confirmed");
      } else {
        const url = r.data?.checkoutUrl || r.data?.approveUrl;
        if (!url || !r.data?.orderId) throw new Error();
        sessionStorage.setItem(
          "currentOrderId",
          JSON.stringify(r.data.orderId),
        );
        window.location.assign(url);
      }
    } catch (e) {
      setError(
        e.response?.data?.message ||
          (free
            ? "We couldn’t confirm your enrollment. Try again."
            : "Couldn’t open checkout. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }
  const start = (
    <Link className="pine-action" to={"/course-progress/" + id}>
      Open course <ArrowRight />
    </Link>
  );
  return (
    <main className="campus discovery">
      <div className="campus-wrap">
        <Link className="back" to={back}>
          <ArrowLeft /> All courses
        </Link>
        <div className="course-layout">
          <section className="overview">
            <div className="kicker">{label("category", course.category)}</div>
            <h1>{course.title}</h1>
            <p>{course.subtitle}</p>
            <div className="facts">
              <span>
                <BookOpen />
                {lessons.length} lessons
              </span>
              {course.level && (
                <span>
                  <BarChart3 />
                  {label("level", course.level)}
                </span>
              )}
              {course.primaryLanguage && (
                <span>
                  <Globe />
                  {label("primaryLanguage", course.primaryLanguage)}
                </span>
              )}
            </div>
            <div>
              By <strong>{course.instructorName}</strong>
              {course.date && (
                <>
                  {" "}
                  · Published{" "}
                  {new Date(course.date).toLocaleDateString(undefined, {
                    month: "short",
                    year: "numeric",
                  })}
                </>
              )}
            </div>
          </section>
          <aside className="enroll-box">
            <div className="course-cover">
              <img
                alt=""
                src={course.image || cover(course)}
                onError={(e) => {
                  if (e.target.getAttribute("src") !== cover(course))
                    e.target.src = cover(course);
                }}
              />
              {preview && (
                <button onClick={() => open(preview)}>
                  <PlayCircle />
                  Preview lesson
                </button>
              )}
            </div>
            <div className="purchase">
              {cancelled && !enrolled && (
                <p role="status">
                  Checkout canceled. You can return to Stripe when ready.
                </p>
              )}
              {enrolled ? (
                <>
                  <h2>You’re enrolled</h2>
                  {start}
                </>
              ) : (
                <>
                  <h2>{amount}</h2>
                  {student && amount !== "Price unavailable" ? (
                    <>
                      <button
                        className="pine-action"
                        onClick={() => open("review")}
                      >
                        {free ? "Enroll for free" : "Enroll now"}
                        <ArrowRight />
                      </button>
                      <p>
                        {free
                          ? "No payment required"
                          : "One-time payment via Stripe"}
                      </p>
                    </>
                  ) : (
                    !student && <p>Sign in with a student account to enroll.</p>
                  )}
                </>
              )}
            </div>
          </aside>
          <div className="course-body">
            {objectives.length > 0 && (
              <section>
                <h2>What you’ll learn</h2>
                <ul className="objectives">
                  {objectives.map((o, i) => (
                    <li key={i}>
                      <Check />
                      {o}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h2>Course curriculum</h2>
              {!lessons.length && <p>No lessons available yet.</p>}
              {lessons.map((l, i) => (
                <div key={l._id || i}>
                  {l.moduleTitle &&
                    l.moduleTitle !== lessons[i - 1]?.moduleTitle && (
                      <h3>{l.moduleTitle}</h3>
                    )}
                  <div className="lesson">
                    <small>{String(i + 1).padStart(2, "0")}</small>
                    <span>{l.title}</span>
                    {previewable(l) ? (
                      <button onClick={() => open(l)}>
                        <PlayCircle />
                        Preview
                      </button>
                    ) : enrolled ? (
                      <BookOpen />
                    ) : (
                      <Lock aria-label="Enrollment required" />
                    )}
                  </div>
                </div>
              ))}
            </section>
            {course.description && (
              <section>
                <h2>About this course</h2>
                <p className="whitespace-pre-wrap">{course.description}</p>
              </section>
            )}
            <Community
              enrolled={enrolled}
              participate={
                enrolled ||
                auth.user?.role === "admin" ||
                auth.user?._id === course.instructorId
              }
            />
          </div>
        </div>
        <dialog
          ref={dialog}
          aria-labelledby="enroll-title"
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
          onClose={() => setModal(null)}
        >
          <div className="spread">
            <h2 id="enroll-title">
              {modal === "review"
                ? "Review enrollment"
                : modal === "confirmed"
                  ? "You’re enrolled"
                  : modal?.title}
            </h2>
            <button
              disabled={busy}
              aria-label="Close"
              onClick={() => dialog.current.close()}
            >
              <X />
            </button>
          </div>
          {modal === "review" ? (
            <>
              <div className="order-line">
                <img
                  src={course.image || cover(course)}
                  alt=""
                  onError={(e) => {
                    if (e.target.getAttribute("src") !== cover(course))
                      e.target.src = cover(course);
                  }}
                />
                <div>
                  <h3>{course.title}</h3>
                  <p>{course.instructorName}</p>
                </div>
              </div>
              <div className="spread">
                <strong>Total</strong>
                <strong>{free ? "Free" : amount + " USD"}</strong>
              </div>
              <p>
                {free
                  ? "This course will be added to My learning. No payment is needed."
                  : "You’ll pay once on Stripe. Return to OpenCampus after checkout to confirm your enrollment."}
              </p>
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="pine-action" onClick={enroll}>
                {busy
                  ? "Please wait…"
                  : free
                    ? "Confirm free enrollment"
                    : "Continue to Stripe"}{" "}
                <ArrowRight />
              </button>
            </>
          ) : modal === "confirmed" ? (
            <>
              <p role="status">{course.title} is now in My learning.</p>
              {start}
            </>
          ) : modal?.videoUrl ? (
            <video controls playsInline src={modal.videoUrl} />
          ) : (
            <p className="whitespace-pre-wrap">{modal?.content}</p>
          )}
        </dialog>
      </div>
    </main>
  );
}
