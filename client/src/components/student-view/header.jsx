import { GraduationCap, TvMinimalPlay, Bell, BarChart3, Award } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { useContext, useEffect, useState } from "react";
import { AuthContext } from "@/context/auth-context";
import { fetchNotificationsService, fetchUnreadNotificationCountService, markAllNotificationsReadService, markNotificationReadService } from "@/services";

function StudentViewCommonHeader() {
  const navigate = useNavigate();
  const { resetCredentials } = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  async function loadNotifications() {
    setLoading(true);
    try {
      const [listRes, countRes] = await Promise.all([
        fetchNotificationsService({ page: 1, limit: 10 }),
        fetchUnreadNotificationCountService(),
      ]);
      if (listRes?.success) setNotifications(listRes.data?.items || []);
      if (countRes?.success) setUnreadCount(countRes.data?.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function handleMarkRead(id) {
    const res = await markNotificationReadService(id);
    if (res?.success) {
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, readAt: n.readAt || new Date().toISOString() } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  }

  async function handleMarkAll() {
    const res = await markAllNotificationsReadService();
    if (res?.success) {
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
      setUnreadCount(0);
    }
  }

  function handleLogout() {
    resetCredentials();
    sessionStorage.clear();
  }

  return (
    <header className="flex items-center justify-between p-4 border-b relative">
      <div className="flex items-center space-x-4">
        <Link to="/home" className="flex items-center hover:text-black">
          <GraduationCap className="h-8 w-8 mr-4 " />
          <span className="font-extrabold md:text-xl text-[14px]">
            LMS LEARN
          </span>
        </Link>
        <div className="flex items-center space-x-1">
          <Button
            variant="ghost"
            onClick={() => {
              location.pathname.includes("/courses")
                ? null
                : navigate("/courses");
            }}
            className="text-[14px] md:text-[16px] font-medium"
          >
            Explore Courses
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate("/analytics")}
            className="text-[14px] md:text-[16px] font-medium"
          >
            <BarChart3 className="mr-1 h-4 w-4" />
            Analytics
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate("/certificates")}
            className="text-[14px] md:text-[16px] font-medium"
          >
            <Award className="mr-1 h-4 w-4" />
            Certificates
          </Button>
        </div>
      </div>
      <div className="flex items-center space-x-4">
        <div className="relative">
          <Button variant="ghost" onClick={() => { const next = !open; setOpen(next); if (next) loadNotifications(); }} aria-label="Notifications">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 ? <span className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] text-white">{unreadCount}</span> : null}
          </Button>
          {open ? (
            <div className="absolute right-0 z-50 mt-2 w-80 rounded-md border bg-white shadow-lg">
              <div className="flex items-center justify-between border-b p-3">
                <span className="font-semibold">Notifications</span>
                <button className="text-xs text-blue-600" onClick={handleMarkAll}>Mark all read</button>
              </div>
              <div className="max-h-96 overflow-auto">
                {loading ? <div className="p-3 text-sm text-slate-500">Loading...</div> : null}
                {!loading && notifications.length === 0 ? <div className="p-3 text-sm text-slate-500">No notifications.</div> : null}
                {notifications.map((n) => (
                  <div key={n._id} className={`border-b p-3 text-sm ${n.readAt ? "bg-white" : "bg-slate-50"}`}>
                    <div className="font-medium">{n.title}</div>
                    <div className="text-slate-600">{n.message}</div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{n.createdAt ? new Date(n.createdAt).toLocaleString() : ""}</span>
                      {!n.readAt ? <button className="text-blue-600" onClick={() => handleMarkRead(n._id)}>Mark read</button> : <span>Read</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex gap-4 items-center">
          <div
            onClick={() => navigate("/student-courses")}
            className="flex cursor-pointer items-center gap-3"
          >
            <span className="font-extrabold md:text-xl text-[14px]">
              My Courses
            </span>
            <TvMinimalPlay className="w-8 h-8 cursor-pointer" />
          </div>
          <Button onClick={handleLogout}>Sign Out</Button>
        </div>
      </div>
    </header>
  );
}

export default StudentViewCommonHeader;
