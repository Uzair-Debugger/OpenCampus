import { Replays } from "./Recording";
import { Attendance } from "./Panel";
import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/api/axiosInstance";
import { AuthContext } from "@/context/auth-context";
import "./live.css";
export default function LiveClasses() {
  const { auth } = useContext(AuthContext);
  const host = auth.user.role === "instructor";
  const [data, set] = useState(null),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const r = await api.get("/api/live");
        if (live) set(r.data.data);
      } catch (e) {
        if (live) fail(e.response?.data?.message || "Unable to load classes.");
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [version]);
  async function change(id, status, form) {
    lock(true);
    fail("");
    try {
      if (form) {
        const payload = Object.fromEntries(new FormData(form));
        payload.scheduledAt = new Date(payload.scheduledAt).toISOString();
        await api.post("/api/live", payload);
        form.reset();
      } else await api.patch("/api/live/" + id, { status });
      refresh((v) => v + 1);
    } catch (e) {
      fail(e.response?.data?.message || "Could not save. Try again.");
    } finally {
      lock(false);
    }
  }
  return (
    <main className="campus lecture">
      <div className="campus-wrap">
        <div className="lecture-bar">
          <Link to={host ? "/instructor" : "/dashboard"}>← Dashboard</Link>
          <Link to="/live/preview">Check devices</Link>
        </div>
        <header className="academic-banner">
          <span className="kicker">OpenCampus</span>
          <h1>Live classes</h1>
        </header>
        {error && <p role="alert">{error}</p>}
        {!data && !error && <p>Loading classes…</p>}
        {data && (
          <>
            {host &&
              (data.courses.length ? (
                <form
                  className="plan"
                  onSubmit={(e) => {
                    e.preventDefault();
                    change(null, null, e.currentTarget);
                  }}
                >
                  <label>
                    Course
                    <select name="courseId" required>
                      {data.courses.map((c) => (
                        <option value={c._id} key={c._id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Session title
                    <input
                      required
                      maxLength={100}
                      name="title"
                      placeholder="Workshop title"
                    />
                  </label>
                  <label>
                    Start · local time
                    <input required type="datetime-local" name="scheduledAt" />
                  </label>
                  <button disabled={busy}>Schedule</button>
                </form>
              ) : (
                <p>Publish a course to schedule a class.</p>
              ))}
            {["live", "scheduled", "ended", "cancelled"].map((status) => {
              const items = data.sessions.filter((s) => s.status === status);
              if (!items.length) return null;
              if (status === "ended") items.reverse();
              return (
                <section key={status}>
                  <h2>
                    {
                      {
                        scheduled: "Upcoming",
                        live: "Live now",
                        ended: "Past classes",
                        cancelled: "Cancelled",
                      }[status]
                    }
                  </h2>
                  {items.map((s) => (
                    <article className="lecture-bar" key={s._id}>
                      <div>
                        <small>
                          {
                            data.courses.find((c) => c._id === s.courseId)
                              ?.title
                          }
                        </small>
                        <h3>{s.title}</h3>
                        <time>{new Date(s.scheduledAt).toLocaleString()}</time>
                      </div>
                      <div className="lecture-actions">
                        {host && status === "scheduled" && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() => change(s._id, "live")}
                            >
                              Start class
                            </button>
                            <button
                              className="outline-action"
                              disabled={busy}
                              onClick={() =>
                                confirm("Cancel this class?") &&
                                change(s._id, "cancelled")
                              }
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {status === "ended" && <Replays id={s._id} />}
                        {status === "live" && (
                          <Link className="enter" to={"/live/room/" + s._id}>
                            Join class →
                          </Link>
                        )}
                        {host && ["live", "ended"].includes(status) && (
                          <Attendance id={s._id} />
                        )}
                        {host && status === "live" && (
                          <button
                            disabled={busy}
                            className="outline-action"
                            onClick={() =>
                              confirm("End for everyone?") &&
                              change(s._id, "ended")
                            }
                          >
                            End class
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </section>
              );
            })}
            {!data.sessions.length && <p>No classes scheduled yet.</p>}
          </>
        )}
      </div>
    </main>
  );
}
