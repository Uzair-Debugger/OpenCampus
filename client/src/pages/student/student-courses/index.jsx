import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  CheckCircle,
  Play,
} from "lucide-react";
import { fetchStudentBoughtCoursesService } from "@/services";
import { cover, label } from "../courses/course-info";
import "./learning.css";

const filters = ["All courses", "In progress", "Not started", "Completed"];
function status(c) {
  if (c.status === "completed") return "Completed";
  return c.lastStudied || c.lessonsCompleted ? "In progress" : "Not started";
}
export default function StudentCoursesPage() {
  const [courses, setCourses] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [filter, setFilter] = useState(filters[0]);
  const [query, setQuery] = useState("");
  useEffect(() => {
    let live = true;
    setFailed(false);
    fetchStudentBoughtCoursesService()
      .then((r) => {
        if (!r.success) throw new Error();
        if (live)
          setCourses(
            [...r.data].sort(
              (a, b) =>
                new Date(b.lastStudied || 0) - new Date(a.lastStudied || 0),
            ),
          );
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  const shown = courses?.filter(
    (c) =>
      (filter === filters[0] || filter === status(c)) &&
      [c.title, c.instructorName]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <main className="campus library">
      <div className="campus-wrap">
        <div className="library-title">
          <h1>My courses</h1>
          <Link to="/live">Live classes <ArrowUpRight /></Link>
          <Link to="/dashboard">Dashboard <ArrowUpRight /></Link>
          <Link to="/courses">
            Explore courses <ArrowUpRight />
          </Link>
        </div>
        {failed ? (
          <div role="alert">
            We couldn’t load your courses.{" "}
            <button onClick={() => retry((n) => n + 1)}>Try again</button>
          </div>
        ) : !courses ? (
          <p role="status">Loading courses…</p>
        ) : !courses.length ? (
          <section className="feature">
            <div className="kicker">My learning</div>
            <h2>Choose your first course</h2>
            <p>Courses you join will appear here.</p>
            <Link className="resume" to="/courses">
              Explore courses <ArrowRight />
            </Link>
          </section>
        ) : (
          <>
            <div className="library-tools">
              <div role="group" aria-label="Filter courses">
                {filters.map((f) => (
                  <button
                    key={f}
                    aria-pressed={f === filter}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <label>
                <Search />
                <input
                  type="search"
                  placeholder="Search my courses"
                  aria-label="Search my courses"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
            {!shown.length ? (
              <div role="status">
                No courses match your selection.{" "}
                <button
                  onClick={() => {
                    setFilter(filters[0]);
                    setQuery("");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="shelf">
                {shown.map((c) => {
                  const done = status(c) === "Completed";
                  const fallback = cover(c);
                  return (
                    <Link
                      className="tile"
                      key={c.courseId}
                      to={"/course-progress/" + c.courseId}
                    >
                      <img
                        alt=""
                        src={c.courseImage || fallback}
                        onError={(e) => {
                          if (e.target.getAttribute("src") !== fallback)
                            e.target.src = fallback;
                        }}
                      />
                      <div className="library-copy">
                        <small>
                          {label("category", c.category) || status(c)}
                        </small>
                        <h2>{c.title}</h2>
                        <p>{c.instructorName}</p>
                        <footer>
                          {c.lessonsRequired > 0 ? (
                            <>
                              <div className="spread">
                                <span>
                                  {c.lessonsCompleted} of {c.lessonsRequired}{" "}
                                  lessons
                                </span>
                                <strong>{c.percentComplete}%</strong>
                              </div>
                              <progress
                                value={c.lessonsCompleted}
                                max={c.lessonsRequired}
                                aria-label="Lessons completed"
                              />
                            </>
                          ) : (
                            <p>
                              {c.lessonsRequired === 0
                                ? "No lessons available"
                                : "Progress unavailable"}
                            </p>
                          )}
                          <span className="library-action">
                            {done ? <CheckCircle /> : <Play />}
                            {done
                              ? "Review course"
                              : !c.lessonsRequired
                                ? "Open course"
                                : status(c) === "In progress"
                                  ? "Resume course"
                                  : "Start course"}
                            <ArrowRight />
                          </span>
                        </footer>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
