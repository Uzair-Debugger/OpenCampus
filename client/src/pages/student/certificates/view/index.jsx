import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Copy, Printer } from "lucide-react";
import "../../../course-assessments/academic.css";
import "./diploma.css";
import { AuthContext } from "@/context/auth-context";
import { formatUtcDate } from "@/components/analytics-view/date";
import { fetchMyCertificateService } from "@/services";

function CertificateViewPage() {
  const { certificateId } = useParams();
  const { auth } = useContext(AuthContext);
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchMyCertificateService(certificateId);
      if (!response?.success)
        throw new Error(response?.message || "Certificate not found.");
      setCertificate(response.data?.certificate || null);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Certificate not found.",
      );
    } finally {
      setLoading(false);
    }
  }, [certificateId]);

  useEffect(() => {
    load();
  }, [load]);

  const evidence = certificate?.evidence || {};

  async function copyVerificationLink() {
    const link = `${window.location.origin}/verify-certificate/${certificate.verificationId}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Public verification link copied.");
    } catch {
      setNotice(`Verification link: ${link}`);
    }
  }

  const valid = certificate?.status === "valid";
  return (
    <main className="campus academic credential">
      <div className="campus-wrap">
        <div className="cert-links">
          <Link to="/certificates">
            <ArrowLeft /> Certificates
          </Link>
          {certificate && !loading && !error && (
            <>
              <button onClick={copyVerificationLink}>
                <Copy /> Copy verification link
              </button>
              {valid && (
                <button className="primary" onClick={() => window.print()}>
                  <Printer />
                  Print or save PDF
                </button>
              )}
            </>
          )}
        </div>
        {notice && <p role="status">{notice}</p>}
        {loading ? (
          <p role="status">Loading certificate…</p>
        ) : error || !certificate ? (
          <p role="alert">{error || "Certificate not found."}</p>
        ) : (
          <>
            {!valid ? (
              <div role="alert">
                <h2>Certificate revoked</h2>
                <p>
                  {certificate.courseTitleSnapshot} ·{" "}
                  {certificate.verificationId}
                </p>
                This credential is no longer valid.
              </div>
            ) : (
              <article id="certificate-print">
                <div className="certificate-face">
                  <div className="brand-mark">
                    <img alt="" src="/campus/book.svg" />
                    OpenCampus
                  </div>
                  <h1>Certificate of Completion</h1>
                  <p>This certifies that</p>
                  <div className="recipient">
                    {auth.user?.userName || "Learner"}
                  </div>
                  <p>has successfully completed</p>
                  <h2>{certificate.courseTitleSnapshot}</h2>
                  <footer>
                    <div>
                      Issued on
                      <strong>
                        {new Date(certificate.issueDate).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                            timeZone: "UTC",
                          },
                        )}
                      </strong>
                    </div>
                    <div className="seal">
                      <img alt="" src="/campus/book-light.svg" />
                    </div>
                    <div>
                      Verification ID
                      <strong>{certificate.verificationId}</strong>
                    </div>
                  </footer>
                  <a href={"/verify-certificate/" + certificate.verificationId}>
                    {window.location.origin}/verify-certificate/
                    {certificate.verificationId}
                  </a>
                </div>
              </article>
            )}
            <details className="evidence">
              <summary>Completion details</summary>
              <p>
                Lessons {evidence.lessonsCompleted ?? 0} /{" "}
                {evidence.lessonsRequired ?? 0} · Assignments{" "}
                {evidence.assignmentsSatisfied ?? 0} /{" "}
                {evidence.assignmentsRequired ?? 0} · Quizzes{" "}
                {evidence.quizzesSatisfied ?? 0} /{" "}
                {evidence.quizzesRequired ?? 0}
              </p>
              <p>
                Completed {formatUtcDate(evidence.completedAt)} · Template{" "}
                {certificate.templateVersion}
              </p>
            </details>
          </>
        )}
      </div>
    </main>
  );
}
export default CertificateViewPage;
