function getStripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    const err = new Error("STRIPE_SECRET_KEY is not configured");
    err.status = 500;
    err.code = "STRIPE_NOT_CONFIGURED";
    throw err;
  }
  // Lazy require so the app can still boot in non-payment flows when stripe isn't installed.
  // Install with: npm install stripe
  // eslint-disable-next-line global-require
  const Stripe = require("stripe");
  return new Stripe(key);
}

module.exports = { getStripeClient };
