// Integration check against a freshly seeded local MongoDB database only.
const { execFileSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const db = "opencampus_demo_" + randomBytes(8).toString("hex");
const secret = () => randomBytes(24).toString("hex");
Object.assign(process.env, {
  NODE_ENV: "test",
  MONGO_URI: "mongodb://127.0.0.1:27017/" + db,
  CLIENT_URL: "http://localhost:5173",
  JWT_SECRET: secret(),
  DEMO_DB: db,
  DEMO_PASSWORD: secret(),
});
async function main() {
  execFileSync(process.execPath, [require.resolve("./seed-campus")], {
    stdio: "inherit",
  });
  await mongoose.connect(process.env.MONGO_URI);
  const app = require("../server");
  const listener = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => listener.once("listening", resolve));
  try {
    async function call(
      token,
      path,
      body,
      method = body ? "POST" : "GET",
      status,
    ) {
      const result = await fetch(
        "http://127.0.0.1:" + listener.address().port + path,
        {
          method,
          headers: {
            "content-type": "application/json",
            ...(token ? { authorization: "Bearer " + token } : {}),
          },
          body: JSON.stringify(body),
        },
      );
      const response = await result.json();
      if (status) {
        assert.equal(result.status, status);
        return;
      }
      assert(
        result.ok && response.success,
        path + " " + result.status + " " + response.message,
      );
      return response.data;
    }
    const login = async (name) =>
      (
        await call(null, "/auth/login", {
          userEmail: name + "@example.com",
          password: process.env.DEMO_PASSWORD,
        })
      ).accessToken;
    const instructor = await login("instructor"),
      admin = await login("admin"),
      student = await login("student12");
    const roster = "/instructor/course/roster";
    assert.equal((await call(instructor, roster)).length, 27);
    await call(student, roster, undefined, "GET", 403);
    assert.equal(
      (await call(instructor, "/api/analytics/instructor")).summary
        .confirmedRevenue,
      903,
    );
    assert.equal((await call(admin, "/api/admin/enrollments")).total, 27);
    const course = await require("../models/Course").findOne({
      isFree: true,
      status: "published",
    });
    const courseId = String(course._id);
    await call(
      instructor,
      "/instructor/course/" + courseId,
      undefined,
      "DELETE",
      409,
    );
    await call(student, "/student/course/enroll/" + courseId, {});
    assert.equal((await call(instructor, roster)).length, 28);
    for (const lesson of course.modules[0].lessons)
      await call(student, "/student/course-progress/mark-lecture-viewed", {
        courseId,
        lectureId: lesson._id,
        completed: true,
      });
    const route = "/api/courses/" + courseId;
    const [assignment] = await call(student, route + "/assignments");
    const submission = await call(
      student,
      "/api/assignments/" + assignment._id + "/submissions",
      {
        content:
          "Start by asking the participant to describe their last experience.",
      },
    );
    await call(
      instructor,
      "/api/submissions/" + submission._id + "/grade",
      { score: 92, feedback: "Good opening question." },
      "PATCH",
    );
    const [quiz] = await call(student, route + "/quizzes");
    const base = "/api/quizzes/" + quiz._id;
    const { attemptId } = await call(student, base + "/start", {});
    const result = await call(student, base + "/attempt", {
      attemptId,
      answers: [0],
    });
    assert.equal(result.passed, true);
    const issued = await call(student, "/api/certificates", { courseId });
    const verification = await call(
      null,
      "/api/certificates/" + issued.certificate.verificationId + "/verify",
    );
    assert(!JSON.stringify(verification).includes("example.com"));
    assert.equal(
      (await call(student, "/api/analytics/student")).summary.averageGrade,
      92,
    );
    console.log("Verified enrollment through certificate and analytics");
  } finally {
    listener.close();
    if (mongoose.connection.name === db)
      await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
