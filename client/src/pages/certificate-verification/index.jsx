import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatUtcDate } from "@/components/analytics-view";
import { verifyCertificateService } from "@/services";

function CertificateVerificationPage() {
  const { verificationId } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(verificationId || "");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const verify = useCallback(async (id) => {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await verifyCertificateService(id);
      if (!response?.success) throw new Error(response?.message || "Certificate could not be verified.");
      setResult(response.data);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.message || "Certificate could not be verified.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (verificationId) {
      setInput(verificationId);
      verify(verificationId);
    } else {
      setResult(null);
      setError("");
    }
  }, [verificationId, verify]);

  function handleSubmit(event) {
    event.preventDefault();
    const value = input.trim();
    if (!value) {
      setError("Enter a verification ID.");
      return;
    }
    navigate(`/verify-certificate/${encodeURIComponent(value)}`);
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <p className="text-sm font-semibold text-indigo-600">OpenCampus</p>
          <h1 className="text-3xl font-bold">Verify a certificate</h1>
          <p className="mt-1 text-sm text-slate-600">
            Public verification exposes only the credential status, course title, issue date, and template version.
            Learner identity, grades, and completion evidence are never shown here.
          </p>
        </div>

        <Card>
          <CardHeader><CardTitle>Verification ID</CardTitle></CardHeader>
          <CardContent>
            <form className="flex flex-wrap gap-2" onSubmit={handleSubmit}>
              <Input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="OC-2026-XXXXXXXXXXXXXXXX"
                aria-label="Certificate verification ID"
              />
              <Button type="submit" disabled={loading}>Verify</Button>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <Card><CardContent className="pt-6"><p role="status" className="text-sm text-slate-600">Verifying certificate…</p></CardContent></Card>
        ) : error ? (
          <div role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        ) : result ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-3">
                <span>Verification result</span>
                <span className={`rounded px-2 py-1 text-xs font-semibold ${result.valid ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                  {result.valid ? "Valid" : "Not valid"}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div><span className="font-semibold">Verification ID:</span> <span className="font-mono">{result.verificationId}</span></div>
              <div><span className="font-semibold">Course:</span> {result.courseTitle}</div>
              <div><span className="font-semibold">Issue date:</span> {formatUtcDate(result.issueDate)}</div>
              <div><span className="font-semibold">Template:</span> {result.templateVersion}</div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-slate-500">Enter a verification ID to check a certificate.</p>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap gap-2">
          <Link to="/auth"><Button variant="outline">Sign in</Button></Link>
          <Link to="/"><Button variant="ghost">Home</Button></Link>
        </div>
      </div>
    </div>
  );
}

export default CertificateVerificationPage;
