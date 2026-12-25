import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Award, ArrowUpRight, Copy } from "lucide-react";
import "../../course-assessments/academic.css";
import { formatUtcDate } from "@/components/analytics-view/date";
import {
  fetchMyCertificatesService,
  fetchStudentAnalyticsService,
  issueCertificateService,
} from "@/services";

function StudentCertificatesPage() {
  const [certificates, setCertificates] = useState({
    items: [],
    pagination: null,
  });
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [issuingCourseId, setIssuingCourseId] = useState("");
  const [issueDetails, setIssueDetails] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [certificateResponse, analyticsResponse] = await Promise.all([
        fetchMyCertificatesService({ page: 1, limit: 50 }),
        fetchStudentAnalyticsService({ limit: 100 }),
      ]);
      if (!certificateResponse?.success)
        throw new Error(
          certificateResponse?.message || "Certificates could not be loaded.",
        );
      setCertificates(
        certificateResponse.data || { items: [], pagination: null },
      );
      if (analyticsResponse?.success) {
        setCourses(analyticsResponse.data?.courseOverview?.items || []);
      }
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Certificates could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const issuedCourseIds = useMemo(
    () =>
      new Set(
        (certificates.items || []).map((certificate) =>
          String(certificate.courseId),
        ),
      ),
    [certificates.items],
  );
  const requestableCourses = useMemo(
    () =>
      courses.filter(
        (course) =>
          !issuedCourseIds.has(String(course.courseId)) &&
          (course.status === "completed" ||
            Number(course.percentComplete) === 100),
      ),
    [courses, issuedCourseIds],
  );

  async function handleIssue(courseId) {
    setIssuingCourseId(courseId);
    setNotice("");
    setError("");
    setIssueDetails([]);
    try {
      const response = await issueCertificateService(courseId);
      if (!response?.success)
        throw new Error(
          response?.message || "Certificate could not be issued.",
        );
      setNotice(response.message || "Certificate issued.");
      await load();
    } catch (requestError) {
      const responseData = requestError?.response?.data;
      setError(
        responseData?.message ||
          requestError?.message ||
          "Certificate could not be issued.",
      );
      setIssueDetails(
        Array.isArray(responseData?.details)
          ? responseData.details.slice(0, 8)
          : [],
      );
    } finally {
      setIssuingCourseId("");
    }
  }

  async function copyVerificationLink(verificationId) {
    const link = `${window.location.origin}/verify-certificate/${verificationId}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Public verification link copied.");
    } catch {
      setNotice(`Verification link: ${link}`);
    }
  }

  return (
    <main className="campus academic">
      <div className="campus-wrap">
        <header className="academic-banner">
          <div className="kicker">My learning</div>
          <h1>Certificates</h1>
        </header>
        <div className="cert-links">
          <Link to="/verify-certificate">
            Verify a certificate <ArrowUpRight />
          </Link>
          <Link to="/analytics">
            Learning analytics <ArrowUpRight />
          </Link>
        </div>
        {notice && <p role="status">{notice}</p>}
        {error && (
          <div role="alert">
            {error}
            {issueDetails.map((item, i) => (
              <p key={i}>{item.message}</p>
            ))}
            <button onClick={load}>Refresh</button>
          </div>
        )}
        {loading ? (
          <p role="status">Loading certificates…</p>
        ) : (
          <>
            <h2>Issued certificates</h2>
            <p>
              Public links show the course, issue date and verification details.
              Your name and grades stay private.
            </p>
            {!certificates.items.length && (
              <p className="blank">
                No certificates yet.{" "}
                <Link to="/student-courses">Go to my courses</Link>
              </p>
            )}
            {certificates.items.map((c) => (
              <article className="award-row" key={c._id}>
                <Award />
                <div>
                  <h3>{c.courseTitleSnapshot}</h3>
                  <p>
                    {c.status === "valid" ? "Issued" : "Revoked"} ·{" "}
                    {formatUtcDate(c.issueDate)}
                  </p>
                  <small>{c.verificationId}</small>
                </div>
                <div className="cert-links">
                  <button
                    onClick={() => copyVerificationLink(c.verificationId)}
                  >
                    <Copy /> Copy link
                  </button>
                  <Link className="primary" to={"/certificates/" + c._id}>
                    View certificate
                  </Link>
                </div>
              </article>
            ))}
            <h2>Request a certificate</h2>
            <p>
              OpenCampus checks your lessons, assignments and quizzes before
              issuing a certificate.
            </p>
            {!requestableCourses.length && (
              <p className="blank">No courses awaiting a request.</p>
            )}
            {requestableCourses.map((c) => (
              <article className="award-row" key={c.courseId}>
                <div>
                  <h3>{c.title}</h3>
                  <Link to={"/course/" + c.courseId + "/assessments"}>
                    Check assessments
                  </Link>
                </div>
                <button
                  className="primary"
                  disabled={!!issuingCourseId}
                  onClick={() => handleIssue(c.courseId)}
                >
                  {issuingCourseId === c.courseId
                    ? "Checking…"
                    : "Request certificate"}
                </button>
              </article>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
export default StudentCertificatesPage;
