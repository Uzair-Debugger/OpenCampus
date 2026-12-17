const NODE_ENV = process.env.NODE_ENV || "development";

function validateEnvironment() {
  const required = ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"];
  if (NODE_ENV === "production") {
    required.push("PAYPAL_CLIENT_ID", "PAYPAL_SECRET_ID", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET");
  }

  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  if (NODE_ENV !== "development" && process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }
  return {
    nodeEnv: NODE_ENV,
    mongoUri: process.env.MONGO_URI,
    port: Number(process.env.PORT || 5000),
    clientUrl: process.env.CLIENT_URL,
  };
}

module.exports = { validateEnvironment };
