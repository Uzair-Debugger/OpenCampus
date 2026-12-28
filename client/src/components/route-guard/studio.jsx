import { Link, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "@/context/auth-context";
import { LogOut } from "lucide-react";
import "./studio.css";
export default function Studio({ children }) {
  const { auth, resetCredentials } = useContext(AuthContext);
  const { pathname, search } = useLocation();
  const admin = pathname.startsWith("/admin");
  const root = admin ? "/admin" : "/instructor";
  const links = admin
    ? [
        ["Administration", ""],
        ["Analytics", "/analytics"],
      ]
    : [
        ["Overview", ""],
        ["Courses", "?view=courses"],
        ["Students", "?view=students"],
        ["Live", "/live"],
        ["Grading", "?view=grading"],
        ["Analytics", "/analytics"],
      ];
  return (
    <div className="studio">
      <header className="studio-top">
        <div>
          <Link to={root} className="signature">
            <img src="/campus/book.svg" alt="" />
            OpenCampus
          </Link>
          <nav>
            {links.map(([label, url]) => (
              <Link
                key={label}
                to={url === "/live" ? url : root + url}
                aria-current={
                  pathname + search === (url === "/live" ? url : root + url)
                    ? "page"
                    : undefined
                }
              >
                {label}
              </Link>
            ))}
          </nav>
          <span>{auth.user.userName}</span>
          <button
            onClick={resetCredentials}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <div className="desk">{children}</div>
    </div>
  );
}
