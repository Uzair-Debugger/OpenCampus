const Order = require("../../models/Order");
const { getStripeClient } = require("../../helpers/stripe");
const { finalizePaidOrder } = require("../../controllers/student-controller/order-controller");

async function handleStripeWebhook(req, res) {
  const signature = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(500).json({ success: false, message: "STRIPE_WEBHOOK_SECRET is not configured" });
  }

  let event;
  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const orderId = session?.metadata?.orderId;
    if (orderId) {
      const order = await Order.findById(orderId);
      if (order && String(order.stripeSessionId || "") === String(session.id)) {
        await finalizePaidOrder(order, {
          paymentId: session.id,
          payerId: session.customer || "",
          stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
        });
      }
    }
  }

  return res.json({ received: true });
}

module.exports = { handleStripeWebhook };
