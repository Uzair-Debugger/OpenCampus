import { Link } from "react-router-dom";
export default function NotFoundPage() {
  return (
    <main className="studio">
      <div className="desk">
        <div className="mast">
          <span>OpenCampus · 404</span>
          <h1>Page not found</h1>
        </div>
        <Link className="action" to="/auth">
          Return to OpenCampus
        </Link>
      </div>
    </main>
  );
}
