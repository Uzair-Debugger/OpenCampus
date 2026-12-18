import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { captureAndFinalizePaymentService } from "@/services";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

function PaymentReturnPage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const paymentId = params.get("paymentId");
  const payerId = params.get("PayerID");
  const stripeSessionId = params.get("session_id");
  const orderIdFromUrl = params.get("order_id");
  const [error, setError] = useState("");

  useEffect(() => {
    const sessionPaymentId = stripeSessionId || paymentId;
    const hasPayer = Boolean(payerId || stripeSessionId);
    if (sessionPaymentId && hasPayer) {
      async function capturePayment() {
        try {
          const storedOrderId = JSON.parse(sessionStorage.getItem("currentOrderId") || "null");
          const orderId = orderIdFromUrl || storedOrderId;
          const response = await captureAndFinalizePaymentService(
            sessionPaymentId,
            payerId || "",
            orderId
          );

          if (response?.success) {
            sessionStorage.removeItem("currentOrderId");
            window.location.href = "/student-courses";
            return;
          }
          setError(response?.message || "Payment could not be finalized.");
        } catch (e) {
          setError(e?.response?.data?.message || "Payment could not be finalized.");
        }
      }

      capturePayment();
    }
  }, [payerId, paymentId, stripeSessionId, orderIdFromUrl]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{error ? `Payment issue: ${error}` : "Processing payment... Please wait"}</CardTitle>
      </CardHeader>
    </Card>
  );
}

export default PaymentReturnPage;
