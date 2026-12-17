require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const { validateEnvironment } = require("../config/environment");
const { backfillEnrollments } = require("../services/enrollment-service");

async function run() {
  const env = validateEnvironment();
  await mongoose.connect(env.mongoUri);
  const result = await backfillEnrollments();
  console.info(JSON.stringify({ level: "info", event: "enrollment_backfill_complete", ...result }));
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error(JSON.stringify({ level: "error", event: "enrollment_backfill_failed", message: error.message }));
  await mongoose.disconnect();
  process.exitCode = 1;
});
