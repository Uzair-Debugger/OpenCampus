import { useContext, useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { AuthContext } from "@/context/auth-context";
import {
  fetchInstructorAnalyticsService,
  fetchInstructorCourseListService,
  fetchRosterService,
  deleteCourseService,
} from "@/services";
const home = "/instructor";
const grading = (id) => home + "/course/" + id + "/assessments";
function Roster({ rows }) {
  const [page, go] = useState(0);
  const [search, set] = useState("");
  const [course, filter] = useState("");
  const results = rows.filter(
    (r) =>
      (!course || r.courseId === course) &&
      (r.name + " " + r.email).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section>
      <div className="bar">
        <h2>Enrollments ({results.length})</h2>
        <input
          type="search"
          aria-label="Find a student"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => {
            go(0);
            set(e.target.value);
          }}
        />
        <select
          aria-label="Filter by course"
          value={course}
          onChange={(e) => {
            go(0);
            filter(e.target.value);
          }}
        >
          <option value="">All courses</option>
          {[...new Map(rows.map((r) => [r.courseId, r.title]))].map(
            ([id, t]) => (
              <option key={id} value={id}>
                {t}
              </option>
            ),
          )}
        </select>
      </div>
      {!results.length && <p>No matching enrollments.</p>}
      {results.slice(page * 8, page * 8 + 8).map((r) => (
        <div className="studio-row" key={r.id}>
          <div>
            <strong>{r.name}</strong>
            <small>{r.email}</small>
          </div>
          <div>
            <strong>{r.title}</strong>
            <small>
              {r.lessonsCompleted} of {r.lessonsRequired} lessons · {r.status}
            </small>
          </div>
          <div>
            <progress
              max="100"
              value={r.percentComplete}
              aria-label="Course progress"
            />{" "}
            {r.percentComplete}%
            <small>
              {r.lastActive
                ? "Last lesson " + new Date(r.lastActive).toLocaleDateString()
                : "No activity"}
            </small>
          </div>
          <Link to={grading(r.courseId)}>
            Assessments <ArrowRight />
          </Link>
        </div>
      ))}
      {results.length > 8 && (
        <div className="bar">
          <button disabled={page === 0} onClick={() => go(page - 1)}>
            Previous
          </button>
          Page {page + 1} of {Math.ceil(results.length / 8)}
          <button
            disabled={(page + 1) * 8 >= results.length}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export default function Instructor() {
  const { auth } = useContext(AuthContext);
  const [params] = useSearchParams();
  const view = params.get("view") || "overview";
  const [data, set] = useState(null),
    [error, fail] = useState(""),
    [retry, refresh] = useState(0);
  const [busy, lock] = useState(false);
  useEffect(() => {
    let live = true;
    set(null);
    fail("");
    const load =
      view === "students"
        ? fetchRosterService()
        : view === "overview"
          ? fetchInstructorAnalyticsService()
          : fetchInstructorCourseListService();
    load
      .then((r) => {
        if (!r.success) throw Error();
        if (live) set(r.data);
      })
      .catch(() => {
        if (live) fail("Couldn’t load this view.");
      });
    return () => {
      live = false;
    };
  }, [view, retry]);
  async function remove(c) {
    if (!window.confirm("Permanently delete " + c.title + "?")) return;
    lock(true);
    try {
      const result = await deleteCourseService(c._id);
      if (!result.success) throw Error();
      refresh((n) => n + 1);
    } catch (e) {
      fail(e.response?.data?.message || "Couldn’t delete this course.");
    } finally {
      lock(false);
    }
  }
  const titles = {
    overview: "Welcome back, " + auth.user.userName.split(" ")[0],
    courses: "Your courses",
    students: "Student management",
    grading: "Assessment & grading",
  };
  const s = data?.summary;
  const courses = Array.isArray(data)
    ? data
    : data?.coursePerformance?.items || [];
  return (
    <main className="studio-home" key={view}>
      <div className="mast">
        <span>Instructor workspace</span>
        <h1>{titles[view] || "Courses"}</h1>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => refresh((n) => n + 1)}>Retry</button>
        </p>
      )}
      {!data && !error && <p role="status">Loading…</p>}
      {data &&
        (view === "students" ? (
          Array.isArray(data) && <Roster rows={data} />
        ) : (
          <>
            {s && (
              <div className="figures">
                {[
                  [s.uniqueStudents, "Students", "students"],
                  [s.publishedCourseCount, "Published courses", "courses"],
                  [s.submissionBacklog, "Awaiting grades", "grading"],
                  [
                    "$" + s.confirmedRevenue.toFixed(2),
                    "Revenue · last 30 days",
                    "analytics",
                  ],
                ].map(([n, t, url]) => (
                  <Link
                    key={t}
                    to={
                      home +
                      (url === "analytics" ? "/analytics" : "?view=" + url)
                    }
                  >
                    <b>{n}</b>
                    {t}
                  </Link>
                ))}
              </div>
            )}
            <div className="bar">
              <h2>
                {view === "grading"
                  ? "Select a course"
                  : s
                    ? "Course performance"
                    : "Course library"}
              </h2>
              <Link className="action" to={home + "/create-new-course"}>
                <Plus /> Create course
              </Link>
            </div>
            {!courses.length && <p>No courses yet.</p>}
            {courses.map((c, i) => {
              const id = c.courseId || c._id;
              return (
                <div className="studio-row course-item" key={id}>
                  <img alt="" src={c.image || "/campus/" + (i % 7) + ".svg"} />
                  <div>
                    <strong>{c.title || "Untitled course"}</strong>
                    <small>
                      {c.status.replaceAll("_", " ")} · {c.enrollmentCount}{" "}
                      enrolled
                    </small>
                  </div>
                  {s ? (
                    <div>
                      <progress
                        value={c.completionRate}
                        max="100"
                        aria-label="Completion"
                      />{" "}
                      {c.completionRate}%
                      <small>{c.submissionBacklog} awaiting grades</small>
                    </div>
                  ) : (
                    <Link to={home + "/edit-course/" + id}>Edit course</Link>
                  )}
                  <Link to={grading(id)}>
                    {view === "grading" ? "Review work" : "Assessments"}{" "}
                    <ArrowRight />
                  </Link>
                  {!s && view === "courses" && !c.enrollmentCount && (
                    <button
                      disabled={busy}
                      onClick={() => remove(c)}
                      aria-label={"Delete " + c.title}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              );
            })}
            {s && (
              <Link className="all-courses" to="/instructor?view=courses">
                Manage all courses <ArrowRight />
              </Link>
            )}
          </>
        ))}
    </main>
  );
}
