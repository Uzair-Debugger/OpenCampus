require("dotenv").config();
const { validateEnvironment } = require("./config/environment");
const env = validateEnvironment();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const authRoutes = require("./routes/auth-routes/index");
const mediaRoutes = require("./routes/instructor-routes/media-routes");
const instructorCourseRoutes = require("./routes/instructor-routes/course-routes");
const studentViewCourseRoutes = require("./routes/student-routes/course-routes");
const studentViewOrderRoutes = require("./routes/student-routes/order-routes");
const studentCoursesRoutes = require("./routes/student-routes/student-courses-routes");
const studentCourseProgressRoutes = require("./routes/student-routes/course-progress-routes");
const adminRoutes = require("./routes/admin-routes");
const learningRoutes = require("./routes/learning-routes");
const certificateRoutes = require("./routes/certificate-routes");
const aiRoutes = require("./routes/ai-routes");
const { notFound, errorHandler, requestLogger } = require("./middleware/http-middleware");
const { startDeadlineNotifier } = require("./services/deadline-service");
const { handleStripeWebhook } = require("./controllers/student-controller/stripe-webhook-controller");

const app = express();
const PORT = env.port;
const MONGO_URI = env.mongoUri;

app.disable("etag");

app.use(
  cors({
    origin: env.clientUrl,
    methods: ["GET", "POST", "DELETE", "PUT", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Stripe webhook must use raw body for signature verification.
app.post("/api/payments/stripe/webhook", express.raw({ type: "application/json" }), handleStripeWebhook);

app.use(express.json());
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(requestLogger);

app.get("/health", (req, res) => {
  res.json({ success: true, status: "ok", timestamp: new Date().toISOString() });
});

//routes configuration
app.use("/auth", authRoutes);
app.use("/media", mediaRoutes);
app.use("/instructor/course", instructorCourseRoutes);
app.use("/student/course", studentViewCourseRoutes);
app.use("/student/order", studentViewOrderRoutes);
app.use("/student/courses-bought", studentCoursesRoutes);
app.use("/student/course-progress", studentCourseProgressRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/live", require("./routes/live"));
app.use("/api", learningRoutes);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  mongoose
    .connect(MONGO_URI)
    .then(() => console.info(JSON.stringify({ level: "info", event: "mongodb_connected" })))
    .catch((error) => {
      console.error(JSON.stringify({ level: "error", event: "mongodb_connection_failed", message: error.message }));
      process.exitCode = 1;
    });
  mongoose.connection.once("open", () => {
    startDeadlineNotifier();
    const httpServer = require("node:http").createServer(app);
    require("./live/socket").attach(httpServer, app, env.clientUrl);
    httpServer.listen(PORT, () => {
      console.info(JSON.stringify({ level: "info", event: "server_started", port: PORT }));
    });
  });
  mongoose.connection.on("error", (error) => {
    console.error(JSON.stringify({ level: "error", event: "mongodb_error", message: error.message }));
  });
}

module.exports = app;
