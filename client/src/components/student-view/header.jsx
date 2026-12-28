import { Bell, Search, Menu, ChevronDown, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useContext, useState, useEffect, useRef } from "react";
import { AuthContext } from "@/context/auth-context";
import {
  fetchNotificationsService,
  fetchUnreadNotificationCountService,
  markAllNotificationsReadService,
  markNotificationReadService,
} from "@/services";
import { useCatalog } from "./use-catalog";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "./campus.css";

const links = [
  ["Home", "/home"],
  ["Explore", "/courses"],
  ["My learning", "/student-courses"],
  ["Live classes", "/live"],
  ["Dashboard", "/dashboard"],
  ["Analytics", "/analytics"],
  ["Certificates", "/certificates"],
  ["Profile", "/profile"],
];

export default function StudentViewCommonHeader() {
  const { auth, resetCredentials } = useContext(AuthContext);
  const name = auth.user?.userName || "Student";
  const [panel, setPanel] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const location = useLocation();
  const catalog = useCatalog(query.trim(), panel === "Search courses");

  useEffect(() => {
    dialog.current.close();
  }, [location]);
  useEffect(() => {
    const key = (e) => {
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.target.closest(
          "input, textarea, select, [contenteditable], dialog, [role=dialog]",
        )
      ) {
        e.preventDefault();
        setPanel("Search courses");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!panel) return;
    dialog.current.showModal();
    dialog.current.querySelector("input")?.focus();
  }, [panel]);
  useEffect(() => {
    let live = true;
    fetchUnreadNotificationCountService()
      .then((r) => {
        if (live && r.success) setCount(r.data.unreadCount);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  async function notifications() {
    setPanel("Notifications");
    setBusy(true);
    setNotice("Loading notifications…");
    try {
      const r = await fetchNotificationsService({ page: 1, limit: 10 });
      if (!r.success) throw new Error();
      setItems(r.data.items);
      setNotice(r.data.items.length ? "" : "No notifications yet.");
    } catch {
      setNotice("Couldn’t load notifications.");
      setItems([]);
    } finally {
      setBusy(false);
    }
  }
  async function mark(id) {
    setBusy(true);
    try {
      const r = await (id
        ? markNotificationReadService(id)
        : markAllNotificationsReadService());
      if (!r.success) throw new Error();
      setItems((prev) =>
        prev.map((n) => (!id || id === n._id ? { ...n, readAt: true } : n)),
      );
      setCount((n) => (id ? Math.max(0, n - 1) : 0));
      setNotice("");
    } catch {
      setNotice("Couldn’t update notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const navigation = links.map(([label, to]) => (
    <NavLink
      key={to}
      to={to}
      onClick={() => dialog.current.close()}
      className={({ isActive }) =>
        isActive ||
        (to === "/courses" &&
          location.pathname.startsWith("/course/details/")) ||
        (to === "/home" && location.pathname === "/")
          ? "selected"
          : ""
      }
    >
      {label}
    </NavLink>
  ));
  return (
    <header className="campus campus-head">
      <div className="campus-wrap">
        <Link className="wordmark" to="/home">
          <img src="/campus/book.svg" alt="" />
          OpenCampus
        </Link>
        <nav aria-label="Student">{navigation.slice(0, 3)}</nav>
        <div className="tools">
          <button
            className="search"
            aria-label="Search courses"
            onClick={() => setPanel("Search courses")}
          >
            <Search />
            <span>Search courses</span>
            <kbd>/</kbd>
          </button>
          <button
            aria-label={
              count ? "Notifications, " + count + " unread" : "Notifications"
            }
            onClick={notifications}
          >
            <Bell />
            {count > 0 && <b>{count > 99 ? "99+" : count}</b>}
          </button>
          <button
            className="account"
            aria-label="Account"
            onClick={() => setPanel("Account")}
          >
            <span>{name.slice(0, 2).toUpperCase()}</span>
            <ChevronDown />
          </button>
          <button
            className="menu"
            aria-label="Menu"
            onClick={() => setPanel("Menu")}
          >
            <Menu />
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="campus-panel"
        onCancel={() => {
          setPanel("");
          setQuery("");
        }}
        onClose={() => {
          if (dialog.current?.open) return;
          setPanel("");
          setQuery("");
        }}
      >
        <div className="spread">
          <h2 id="campus-panel">{panel}</h2>
          <button aria-label="Close" onClick={() => dialog.current.close()}>
            <X />
          </button>
        </div>
        {panel === "Search courses" ? (
          <>
            <input
              type="search"
              aria-label="Search course titles"
              placeholder="Search the course catalog"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div aria-live="polite">
              {catalog.loading ? (
                "Searching…"
              ) : catalog.failed ? (
                <button onClick={catalog.retry}>
                  Search unavailable. Retry
                </button>
              ) : catalog.items?.length === 0 ? (
                "No matching courses. Try another title."
              ) : (
                catalog.items?.map((c) => (
                  <Link key={c._id} to={"/course/details/" + c._id}>
                    {c.title}
                  </Link>
                ))
              )}
            </div>
          </>
        ) : panel === "Notifications" ? (
          <>
            <p role="status">{notice}</p>
            {count > 0 && (
              <button disabled={busy} onClick={() => mark()}>
                Mark all read
              </button>
            )}
            {items.map((n) => (
              <article key={n._id}>
                <strong>{n.title}</strong>
                <p>{n.message}</p>
                <small>
                  {n.createdAt && new Date(n.createdAt).toLocaleString()}
                </small>
                {n.readAt ? (
                  " · Read"
                ) : (
                  <button disabled={busy} onClick={() => mark(n._id)}>
                    Mark read
                  </button>
                )}
              </article>
            ))}
          </>
        ) : (
          <>
            <p>{name}</p>
            {navigation}
            <button
              onClick={() => {
                resetCredentials();
                sessionStorage.clear();
              }}
            >
              Sign out
            </button>
          </>
        )}
      </dialog>
    </header>
  );
}
