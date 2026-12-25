import Studio from "./studio";
import { Navigate, useLocation } from "react-router-dom";
import { Fragment } from "react";

function RouteGuard({ authenticated, user, element }) {
  const location = useLocation();

  if (!authenticated && !location.pathname.includes("/auth")) {
    return <Navigate to="/auth" />;
  }

  if (authenticated && location.pathname.includes("/auth")) {
    if (user.role === "admin") return <Navigate to="/admin" />;
    if (user.role === "instructor") return <Navigate to="/instructor" />;
    return <Navigate to="/home" />;
  }

  if (
    authenticated &&
    location.pathname.includes("instructor") &&
    !["instructor", "admin"].includes(user.role)
  ) {
    return <Navigate to="/home" />;
  }
  if (
    authenticated &&
    location.pathname.includes("admin") &&
    user.role !== "admin"
  ) {
    return (
      <Navigate to={user.role === "instructor" ? "/instructor" : "/home"} />
    );
  }

  if (/^\/(admin|instructor)(\/|$)/.test(location.pathname))
    return (
      <Studio>
        <Fragment key={location.pathname + location.search}>{element}</Fragment>
      </Studio>
    );
  return <Fragment>{element}</Fragment>;
}

export default RouteGuard;
