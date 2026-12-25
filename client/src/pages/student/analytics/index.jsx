import { useState, useContext, useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  Award,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { AuthContext } from "@/context/auth-context";
import {
  fetchStudentAnalyticsService,
  updateStudentNameService,
} from "@/services";
import "../../course-assessments/academic.css";
import "./record.css";

function Profile() {
  const {
    auth: { user },
    updateName,
  } = useContext(AuthContext);
  const [name, edit] = useState(user.userName);
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    say("");
    try {
      const result = await updateStudentNameService(name.trim());
      if (!result.success) throw new Error();
      updateName(result.data.userName);
      edit(result.data.userName);
      say("Name saved.");
    } catch (err) {
      say(
        err.response?.data?.message ||
          "Couldn’t save your name. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="sheet" onSubmit={save}>
      <h2>Account details</h2>
      <label>
        Full name
        <input
          value={name}
          maxLength={80}
          autoComplete="name"
          disabled={busy}
          onChange={(e) => {
            edit(e.target.value);
            say("");
          }}
          required
        />
      </label>
      <label>
        Email address
        <input readOnly value={user.userEmail || ""} />
      </label>
      <p>Your email is used to sign in and can’t be edited here.</p>
      <div className="line">
        <button
          className="save"
          disabled={busy || !name.trim() || name.trim() === user.userName}
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
        <span role="status">{message}</span>
      </div>
    </form>
  );
}

function Courses({ items }) {
  return items.length ? (
    items.map((c, i) => (
      <Link
        className="entry"
        key={c.courseId}
        to={"/course-progress/" + c.courseId}
      >
        <img
          src={c.image || "/campus/" + (i % 7) + ".svg"}
          onError={(e) => {
            e.currentTarget.src = "/campus/" + (i % 7) + ".svg";
          }}
          alt=""
        />
        <div className="grow">
          <strong>{c.title}</strong>
          <p>
            {c.lessonsCompleted} of {c.lessonsRequired} lessons ·{" "}
            {c.status === "completed"
              ? "Completed"
              : c.lastLessonId || c.lessonsCompleted
                ? "In progress"
                : "Not started"}
          </p>
          <div className="track">
            <div style={{ width: c.percentComplete + "%" }} />
          </div>
        </div>
        <b>{c.percentComplete}%</b>
        <ChevronRight />
      </Link>
    ))
  ) : (
    <Link className="entry" to="/courses">
      Explore courses <ArrowUpRight />
    </Link>
  );
}

function Deadlines({ items }) {
  return (
    <section>
      <h2>Upcoming deadlines</h2>
      {!items.length && <p>No upcoming deadlines.</p>}
      {items.map((d) => {
        const date = new Date(d.dueAt);
        return (
          <Link
            key={d.type + d.id}
            className="entry"
            to={
              "/course/" +
              d.courseId +
              "/assessments" +
              (d.type === "quiz" ? "?tab=quizzes" : "")
            }
          >
            <time dateTime={d.dueAt}>
              {date.toLocaleString("en", { month: "short" })}
              <b>{date.getDate()}</b>
            </time>
            <div className="grow">
              <strong>{d.title}</strong>
              <p>
                {d.type === "quiz" ? "Quiz" : "Assignment"} ·{" "}
                {date.toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <ChevronRight />
          </Link>
        );
      })}
    </section>
  );
}

function Report({ data, query, change }) {
  const {
    summary: s,
    completionFunnel: f,
    assessmentOverview: a,
    courseOverview: c,
    recentActivity: r,
    range,
  } = data;
  const pager = (pagination, field) =>
    pagination?.pages > 1 && (
      <div className="line">
        <button
          disabled={pagination.page <= 1}
          onClick={() => change({ ...query, [field]: pagination.page - 1 })}
        >
          Previous
        </button>
        <span>
          {pagination.page} / {pagination.pages}
        </span>
        <button
          disabled={pagination.page >= pagination.pages}
          onClick={() => change({ ...query, [field]: pagination.page + 1 })}
        >
          Next
        </button>
      </div>
    );
  return (
    <>
      <div className="columns">
        <section>
          <h2>Course progress</h2>
          <Courses items={c.items} />
          {pager(c.pagination, "courses")}
        </section>
        <section className="sheet">
          <h2>Completion</h2>
          <div className="entry">
            <div className="dial" style={{ "--rate": f.completionRate + "%" }}>
              <b>{f.completionRate}%</b>
            </div>
            <div>
              <strong>
                {f.completed} of {f.enrolled} courses
              </strong>
              <p>
                {f.started} started · {s.lessonsCompleted} lessons completed
              </p>
            </div>
          </div>
          <p>
            {a.assignmentsTotal} assignments · {a.assignmentsGraded} graded ·{" "}
            {a.assignmentsPending} pending
          </p>
          <p>
            {a.quizzesTotal} quizzes · {s.unreadNotifications} unread
            notifications
          </p>
        </section>
      </div>
      <section className="period">
        <h2>Learning activity</h2>
        <form
          className="line"
          key={range.from + range.to}
          onSubmit={(e) => {
            e.preventDefault();
            change(Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          {["from", "to"].map((k) => (
            <label key={k}>
              {k === "from" ? "From" : "To"} (UTC)
              <input
                type="date"
                name={k}
                required
                defaultValue={range[k].slice(0, 10)}
              />
            </label>
          ))}
          <button className="save">Apply</button>
          <button type="button" onClick={() => change({})}>
            Last 30 days
          </button>
        </form>
        <Stats
          items={[
            [s.assignmentsSubmitted, "Assignments submitted"],
            [s.quizAttempts, "Quiz attempts"],
            [
              s.averageGrade == null ? "—" : s.averageGrade + "%",
              "Average assignment grade",
            ],
            [s.activeLearner ? "Yes" : "No", "Active in period"],
          ]}
        />
      </section>
      <div className="columns">
        <section>
          <h2>Recent activity</h2>
          {!r.items.length && <p>No activity in this period.</p>}
          {r.items.map((item, i) => (
            <div className="entry" key={i}>
              <CheckCircle2 />
              <div>
                <strong>{item.title}</strong>
                <p>
                  {
                    {
                      lesson_completed: "Lesson completed",
                      quiz_attempt: "Quiz submitted",
                      submission: "Assignment submitted",
                      enrolled: "Enrolled",
                      notification: "Notification",
                    }[item.type]
                  }{" "}
                  · {new Date(item.at).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
          {pager(r.pagination, "events")}
        </section>
        <Deadlines items={a.deadlines} />
      </div>
    </>
  );
}
function Stats({ items }) {
  return (
    <dl>
      {items.map(([value, label]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function StudentAnalyticsPage({ view = "analytics" }) {
  const {
    auth: { user },
  } = useContext(AuthContext);
  const [query, change] = useState({});
  const [data, set] = useState(null);
  const [error, fail] = useState("");
  const profile = view === "profile",
    dashboard = view === "dashboard";
  useEffect(() => {
    let live = true;
    set(null);
    fail("");
    const { events = 1, courses = 1, ...dates } = query;
    async function load(page) {
      const result = await fetchStudentAnalyticsService({
        ...dates,
        page,
        limit: 10,
      });
      if (!result.success) throw new Error();
      return result.data;
    }
    Promise.all([load(courses), events === courses ? null : load(events)])
      .then(([base, extra]) => {
        if (live)
          set({
            ...base,
            recentActivity: extra?.recentActivity || base.recentActivity,
          });
      })
      .catch((err) => {
        if (live)
          fail(
            err.response?.data?.message ||
              "Your learning record couldn’t be loaded.",
          );
      });
    return () => {
      live = false;
    };
  }, [query]);
  const s = data?.summary;
  const title = profile
    ? user.userName
    : dashboard
      ? "Welcome back, " + user.userName.split(" ")[0]
      : "Learning analytics";
  const state = error ? (
    <div role="alert">
      {error} <button onClick={() => change({})}>Reset and retry</button>
    </div>
  ) : !data ? (
    <p role="status">Loading your learning record…</p>
  ) : null;
  const award = (
    <Link className="entry" to="/certificates">
      <Award />
      <strong className="grow">My certificates</strong>
      <ArrowUpRight />
    </Link>
  );
  return (
    <main className="campus record">
      <div className="campus-wrap">
        <header className="academic-banner">
          <div className="kicker">
            {profile
              ? "Student profile"
              : dashboard
                ? "Student dashboard"
                : "My learning"}
          </div>
          <h1>{title}</h1>
        </header>
        <nav aria-label="Learning record">
          {["Dashboard", "Analytics", "Profile"].map((t) => (
            <NavLink key={t} to={"/" + t.toLowerCase()}>
              {t}
            </NavLink>
          ))}
        </nav>
        {profile ? (
          <div className="columns">
            <Profile />
            <section>
              <h2>Learning record</h2>
              {state || (
                <>
                  <p>{s.lessonsCompleted} lessons completed</p>
                  <Link className="entry" to="/student-courses">
                    <strong className="grow">My courses</strong>
                    {s.enrolled}
                    <ArrowUpRight />
                  </Link>
                  {award}
                  <Link className="entry" to="/analytics">
                    <strong className="grow">Learning analytics</strong>
                    <ArrowUpRight />
                  </Link>
                </>
              )}
            </section>
          </div>
        ) : (
          state ||
          (dashboard ? (
            <>
              <Stats
                items={[
                  [s.enrolled, "Enrolled courses"],
                  [s.lessonsCompleted, "Lessons completed"],
                  [s.completed, "Courses completed"],
                  [
                    data.assessmentOverview.assignmentsPending,
                    "Pending assignments",
                  ],
                ]}
              />
              <div className="columns">
                <section>
                  <div className="line">
                    <h2>
                      {s.enrolled ? "Continue learning" : "Start learning"}
                    </h2>
                    <Link to="/student-courses">
                      My courses <ArrowRight />
                    </Link>
                  </div>
                  {s.enrolled && !data.continueLearning.items.length ? (
                    <p>All your courses are complete.</p>
                  ) : (
                    <Courses items={data.continueLearning.items} />
                  )}
                </section>
                <aside>
                  <Deadlines items={data.assessmentOverview.deadlines} />
                  {award}
                </aside>
              </div>
            </>
          ) : (
            <Report data={data} query={query} change={change} />
          ))
        )}
      </div>
    </main>
  );
}
