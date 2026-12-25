import { captureAndFinalizePaymentService } from "@/services";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "../courses/discovery.css";

export default function PaymentReturnPage() {
  const { search } = useLocation();
  const [state, setState] = useState("checking");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(search);
    const stripe = params.get("session_id");
    const payment = stripe || params.get("paymentId");
    const payer = params.get("PayerID");
    let live = true;
    async function verify() {
      try {
        const order =
          params.get("order_id") ||
          JSON.parse(sessionStorage.getItem("currentOrderId") || "null");
        if (!payment || (!stripe && !payer) || !order) {
          setState("missing");
          return;
        }
        setState("checking");
        const r = await captureAndFinalizePaymentService(
          payment,
          payer || "",
          order,
        );
        if (!live) return;
        if (!r.success) throw new Error();
        sessionStorage.removeItem("currentOrderId");
        setState("confirmed");
      } catch {
        if (live) setState("error");
      }
    }
    verify();
    return () => {
      live = false;
    };
  }, [search, retry]);
  const titles = {
    checking: "Confirming your payment…",
    missing: "Checkout details missing",
    error: "Payment not confirmed",
    confirmed: "You’re enrolled",
  };
  return (
    <main className="campus discovery">
      <section className="receipt" role="status">
        <h1>{titles[state]}</h1>
        {state === "checking" ? (
          <p>Please keep this page open while we check your enrollment.</p>
        ) : (
          <>
            <p>
              {state === "confirmed"
                ? "Payment confirmed. Your course is ready in My learning."
                : "Check My learning before paying again. If you were charged and the course is missing, contact support with your receipt."}
            </p>
            {state === "error" && (
              <button onClick={() => setRetry((i) => i + 1)}>
                Check payment again
              </button>
            )}
            <Link className="pine-action" to="/student-courses">
              Go to My learning
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
