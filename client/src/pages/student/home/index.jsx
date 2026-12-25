import { useState, useEffect, useContext } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Play } from "lucide-react";
import { AuthContext } from "@/context/auth-context";
import { courseCategories } from "@/config";
import { fetchStudentAnalyticsService } from "@/services";
import { useCatalog } from "@/components/student-view/use-catalog";

function Meter({ course }) {
  const value = Math.max(0, Math.min(100, Number(course.percentComplete) || 0));
  return (
    <div className="completion">
      <span>
        <i style={{ width: value + "%" }} />
      </span>
      {value}% complete
    </div>
  );
}

export default function StudentHomePage() {
  const { auth } = useContext(AuthContext);
  const [attempt, retry] = useState(0);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setFailed(false);
    fetchStudentAnalyticsService()
      .then((r) => {
        if (!r.success) throw new Error();
        if (current) setData(r.data);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  const courses = data?.courseOverview?.items || [];
  const active = data?.continueLearning?.items || [];
  const next =
    active.find((c) => c.lastLessonId || c.percentComplete > 0) || active[0];
  const others = courses.filter((c) => c.courseId !== next?.courseId);
  const catalog = useCatalog("", !!data && !others.length);
  const first = auth.user?.userName?.trim().split(/\s+/)[0];
  const enrolled = data?.summary?.enrolled || 0;
  const loading = !data && !failed;
  const title =
    next?.title ||
    (enrolled
      ? "Ready for your next course?"
      : "What would you like to learn?");
  const cards = others.length
    ? others
    : (catalog.items || []).filter((c) => c._id !== next?.courseId);
  return (
    <div className="campus campus-home">
      <main className="campus-wrap">
        <div className="spread intro">
          <h1>
            Welcome{enrolled ? " back" : ""}
            {first ? ", " + first : ""}.
          </h1>
          {enrolled > 0 && (
            <Link to="/analytics" className="summary">
              Learning activity <ArrowUpRight />
              <small>{data.summary.lessonsCompleted} lessons completed</small>
            </Link>
          )}
        </div>
        {loading ? (
          <div role="status" className="loading">
            Loading your courses…
          </div>
        ) : failed ? (
          <div role="alert">
            We couldn’t load your progress.{" "}
            <button onClick={() => retry((n) => n + 1)}>Try again</button> ·{" "}
            <Link to="/student-courses">My courses</Link>
          </div>
        ) : (
          <>
            <section className="feature">
              <div className="kicker">
                {next ? "Continue learning" : "Explore OpenCampus"}
              </div>
              <h2>{title}</h2>
              {next ? (
                <>
                  <p>
                    {next.lessonsCompleted} of {next.lessonsRequired} required
                    lessons completed
                  </p>
                  <Meter course={next} />
                </>
              ) : (
                <p>Browse courses by subject or search for a specific skill.</p>
              )}
              <Link
                className="resume"
                to={next ? "/course-progress/" + next.courseId : "/courses"}
              >
                {next ? (
                  <>
                    <Play fill="currentColor" />
                    {next.lastLessonId || next.percentComplete
                      ? "Resume lesson"
                      : "Start course"}
                  </>
                ) : (
                  "Explore courses"
                )}
              </Link>
            </section>
            <div className="spread heading">
              <h2>{others.length ? "My courses" : "Discover courses"}</h2>
              <Link to={others.length ? "/student-courses" : "/courses"}>
                View all <ArrowUpRight />
              </Link>
            </div>
            {catalog.failed && !others.length && (
              <button onClick={catalog.retry}>
                Couldn’t load courses. Retry
              </button>
            )}
            {catalog.loading && !others.length && (
              <p role="status">Loading courses…</p>
            )}
            {!others.length && catalog.items && cards.length === 0 && (
              <p>No new courses to show yet.</p>
            )}
            <div className="shelf">
              {cards.slice(0, 3).map((c, i) => {
                const fallback = "/campus/" + i + ".svg";
                return (
                  <Link
                    className="tile"
                    key={c.courseId || c._id}
                    to={
                      c.courseId
                        ? "/course-progress/" + c.courseId
                        : "/course/details/" + c._id
                    }
                  >
                    <img
                      src={c.image || fallback}
                      alt=""
                      onError={(e) => {
                        if (e.currentTarget.getAttribute("src") !== fallback)
                          e.currentTarget.src = fallback;
                      }}
                    />
                    <div>
                      <h3>{c.title}</h3>
                      {c.courseId ? (
                        <Meter course={c} />
                      ) : (
                        <p>{c.instructorName}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
        <div className="heading">
          <h2>Explore by subject</h2>
        </div>
        <div className="subjects">
          {courseCategories.map((c) => (
            <Link
              key={c.id}
              to={"/courses?category=" + encodeURIComponent(c.id)}
            >
              {c.label}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
