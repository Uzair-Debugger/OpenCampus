import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUtcDate } from "@/components/analytics-view";
import {
  fetchMyCertificatesService,
  fetchStudentAnalyticsService,
  issueCertificateService,
} from "@/services";

function StudentCertificatesPage() {
  const [certificates, setCertificates] = useState({ items: [], pagination: null });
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
      if (!certificateResponse?.success) throw new Error(certificateResponse?.message || "Certificates could not be loaded.");
      setCertificates(certificateResponse.data || { items: [], pagination: null });
      if (analyticsResponse?.success) {
        setCourses(analyticsResponse.data?.courseOverview?.items || []);
      }
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.message || "Certificates could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const issuedCourseIds = useMemo(
    () => new Set((certificates.items || []).map((certificate) => String(certificate.courseId))),
    [certificates.items]
  );
  const requestableCourses = useMemo(
    () => courses.filter((course) =>
      !issuedCourseIds.has(String(course.courseId)) &&
      (course.status === "completed" || Number(course.percentComplete) === 100)
    ),
    [courses, issuedCourseIds]
  );

  async function handleIssue(courseId) {
    setIssuingCourseId(courseId);
    setNotice("");
    setError("");
    setIssueDetails([]);
    try {
      const response = await issueCertificateService(courseId);
      if (!response?.success) throw new Error(response?.message || "Certificate could not be issued.");
      setNotice(response.message || "Certificate issued.");
      await load();
    } catch (requestError) {
      const responseData = requestError?.response?.data;
      setError(responseData?.message || requestError?.message || "Certificate could not be issued.");
      setIssueDetails(Array.isArray(responseData?.details) ? responseData.details.slice(0, 8) : []);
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
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-indigo-600">My learning</p>
            <h1 className="text-3xl font-bold">Certificates</h1>
            <p className="mt-1 text-sm text-slate-600">
              Private certificates are visible only to you. Public verification shows minimal metadata.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/verify-certificate"><Button variant="outline">Verify a certificate</Button></Link>
            <Link to="/analytics"><Button variant="outline">Learning analytics</Button></Link>
          </div>
        </div>

        {error ? <div role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
        {notice ? <div className="rounded border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</div> : null}
        {issueDetails.length > 0 ? (
          <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="font-semibold">Remaining requirements</p>
            <ul className="mt-1 list-disc pl-5">
              {issueDetails.map((detail, index) => (
                <li key={`${detail.field}-${index}`}>{detail.message}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {loading ? (
          <Card><CardContent className="pt-6"><p role="status" className="text-sm text-slate-600">Loading certificates…</p></CardContent></Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Issued certificates</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Course</TableHead>
                      <TableHead>Verification ID</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!(certificates.items || []).length ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-slate-500">
                          No certificates issued yet. Complete a course to request one.
                        </TableCell>
                      </TableRow>
                    ) : certificates.items.map((certificate) => (
                      <TableRow key={String(certificate._id)}>
                        <TableCell className="font-medium">{certificate.courseTitleSnapshot}</TableCell>
                        <TableCell className="font-mono text-xs">{certificate.verificationId}</TableCell>
                        <TableCell>{formatUtcDate(certificate.issueDate)}</TableCell>
                        <TableCell>{certificate.status}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            <Link to={`/certificates/${certificate._id}`}>
                              <Button size="sm" variant="outline">View</Button>
                            </Link>
                            <Button size="sm" variant="ghost" onClick={() => copyVerificationLink(certificate.verificationId)}>
                              Copy verify link
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Request a certificate</CardTitle>
              </CardHeader>
              <CardContent>
                {!requestableCourses.length ? (
                  <p className="text-sm text-slate-500">
                    No completed or fully progressed courses are available. Finish all lessons and assessments first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {requestableCourses.map((course) => (
                      <div key={String(course.courseId)} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3">
                        <div>
                          <p className="font-medium">{course.title}</p>
                          <p className="text-xs text-slate-500">
                            {course.percentComplete ?? 0}% complete. Issued only when all requirements pass.
                          </p>
                        </div>
                        <Button
                          size="sm"
                          disabled={Boolean(issuingCourseId)}
                          onClick={() => handleIssue(course.courseId)}
                        >
                          {issuingCourseId === String(course.courseId) ? "Issuing…" : "Request certificate"}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

export default StudentCertificatesPage;
