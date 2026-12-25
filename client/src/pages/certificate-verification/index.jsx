import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { formatUtcDate } from "@/components/analytics-view/date";
import { verifyCertificateService } from "@/services";
import "../course-assessments/academic.css";

export default function CertificateVerificationPage() {
  const { verificationId } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setResult(null);
    setError("");
    if (verificationId)
      verifyCertificateService(verificationId)
        .then((r) => {
          if (!r.success || !r.data) throw new Error();
          if (live) setResult(r.data);
        })
        .catch((e) => {
          if (live)
            setError(
              e.response?.status === 404
                ? "No certificate found. Check the ID and try again."
                : "Couldn’t verify the certificate. Please try again.",
            );
        });
    return () => {
      live = false;
    };
  }, [verificationId, retry]);
  return (
    <main className="campus academic verify">
      <div className="campus-wrap">
        <Link className="wordmark" to="/">
          <img alt="" src="/campus/book.svg" />
          OpenCampus
        </Link>
        <header className="academic-banner">
          <h1>Verify a certificate</h1>
        </header>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const id = e.currentTarget.code.value.trim();
            if (!id) return;
            if (id === verificationId) setRetry((i) => i + 1);
            else navigate("/verify-certificate/" + encodeURIComponent(id));
          }}
        >
          <label>
            Verification ID
            <input
              required
              pattern=".*\S.*"
              key={verificationId}
              name="code"
              defaultValue={verificationId || ""}
              placeholder="OC-YYYY-…"
            />
          </label>
          <button className="primary">Verify</button>
        </form>
        {error ? (
          <p role="alert">{error}</p>
        ) : result ? (
          <article className="verified" role="status">
            <strong>{result.valid ? "Valid certificate" : "Not valid"}</strong>
            <h2>{result.courseTitle}</h2>
            <p>Issued {formatUtcDate(result.issueDate)}</p>
            <p>
              {result.verificationId} · Template {result.templateVersion}
            </p>
          </article>
        ) : verificationId ? (
          <p role="status">Checking certificate…</p>
        ) : (
          <p>Enter the ID printed on the certificate to check its status.</p>
        )}
      </div>
    </main>
  );
}
