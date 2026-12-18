import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AuthContext } from "@/context/auth-context";
import { formatUtcDate } from "@/components/analytics-view";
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
      if (!response?.success) throw new Error(response?.message || "Certificate not found.");
      setCertificate(response.data?.certificate || null);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.message || "Certificate not found.");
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

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #certificate-print, #certificate-print * { visibility: visible; }
          #certificate-print { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; border: 8px solid #312e81 !important; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-indigo-600">My certificates</p>
            <h1 className="text-2xl font-bold">Certificate detail</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/certificates"><Button variant="outline">Back to certificates</Button></Link>
            {certificate ? (
              <>
                <Button variant="outline" onClick={copyVerificationLink}>Copy verify link</Button>
                <Button onClick={() => window.print()}>Print / Save as PDF</Button>
              </>
            ) : null}
          </div>
        </div>

        {notice ? <div className="no-print rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div> : null}
        {loading ? (
          <Card><CardContent className="pt-6"><p role="status" className="text-sm text-slate-600">Loading certificate…</p></CardContent></Card>
        ) : error ? (
          <div role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        ) : !certificate ? (
          <Card><CardContent className="pt-6"><p className="text-sm text-slate-600">Certificate not found.</p></CardContent></Card>
        ) : (
          <Card id="certificate-print" className="border-4 border-indigo-900 bg-white">
            <CardContent className="space-y-8 p-10 text-center">
              <div>
                <p className="text-sm font-semibold tracking-widest text-indigo-700">OPENCAMPUS</p>
                <h2 className="mt-2 text-4xl font-bold text-slate-900">Certificate of Completion</h2>
              </div>
              <div>
                <p className="text-sm text-slate-500">This certifies that</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{auth?.user?.userName || "Learner"}</p>
                <p className="mt-3 text-sm text-slate-500">has successfully completed</p>
                <p className="mt-1 text-xl font-semibold text-indigo-800">{certificate.courseTitleSnapshot}</p>
              </div>
              <div className="grid gap-3 text-left text-sm sm:grid-cols-2">
                <div><span className="font-semibold">Verification ID:</span> <span className="font-mono">{certificate.verificationId}</span></div>
                <div><span className="font-semibold">Issue date:</span> {formatUtcDate(certificate.issueDate)}</div>
                <div><span className="font-semibold">Status:</span> {certificate.status}</div>
                <div><span className="font-semibold">Template:</span> {certificate.templateVersion}</div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-4 text-left text-sm">
                <p className="font-semibold">Completion evidence</p>
                <ul className="mt-2 grid gap-1 sm:grid-cols-3">
                  <li>Lessons: {evidence.lessonsCompleted ?? 0} / {evidence.lessonsRequired ?? 0}</li>
                  <li>Assignments: {evidence.assignmentsSatisfied ?? 0} / {evidence.assignmentsRequired ?? 0}</li>
                  <li>Quizzes: {evidence.quizzesSatisfied ?? 0} / {evidence.quizzesRequired ?? 0}</li>
                </ul>
                <p className="mt-2 text-xs text-slate-500">
                  Completed at: {formatUtcDate(evidence.completedAt)}
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Verify publicly at {window.location.origin}/verify-certificate/{certificate.verificationId}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default CertificateViewPage;
