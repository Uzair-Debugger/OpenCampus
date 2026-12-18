const test = require("node:test");
const assert = require("node:assert/strict");

const analyticsService = require("../services/analytics-service");
const controller = require("../controllers/analytics-controller");

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function withStub(name, value, run) {
  const original = analyticsService[name];
  analyticsService[name] = value;
  try {
    await run();
  } finally {
    analyticsService[name] = original;
  }
}

test("student analytics always uses the JWT identity, never a query userId", async () => {
  let received = null;
  const res = makeResponse();
  await withStub("getStudentAnalytics", async (args) => {
    received = args;
    return { summary: { enrolled: 1 } };
  }, async () => {
    await controller.getStudentSummary(
      { user: { _id: "student-1", role: "student" }, query: { userId: "other-student", from: "2026-01-01" } },
      res,
      (error) => { throw error; }
    );
  });

  assert.equal(received.userId, "student-1");
  assert.equal(received.query.userId, "other-student");
  assert.equal(res.body.success, true);
});

test("instructor analytics cannot be redirected to another instructor by query", async () => {
  let received = null;
  const res = makeResponse();
  await withStub("getInstructorAnalytics", async (args) => {
    received = args;
    return { summary: {} };
  }, async () => {
    await controller.getInstructorSummary(
      {
        user: { _id: "instructor-1", role: "instructor" },
        query: { instructorId: "65b000000000000000000001" },
      },
      res,
      (error) => { throw error; }
    );
  });

  assert.equal(String(received.instructorId), "instructor-1");
});

test("admin may explicitly request another instructor's aggregates", async () => {
  let received = null;
  const res = makeResponse();
  const instructorId = "65b000000000000000000001";
  await withStub("getInstructorAnalytics", async (args) => {
    received = args;
    return { summary: {} };
  }, async () => {
    await controller.getInstructorSummary(
      { user: { _id: "admin-1", role: "admin" }, query: { instructorId } },
      res,
      (error) => { throw error; }
    );
  });

  assert.equal(String(received.instructorId), instructorId);
});

test("course analytics denies a non-owner even when the service returns data", async () => {
  const res = makeResponse();
  await withStub("getCourseAnalytics", async () => ({
    course: { _id: "65b000000000000000000002", instructorId: "65b000000000000000000003" },
    summary: {},
  }), async () => {
    await controller.getCourseSummary(
      {
        user: { _id: "65b000000000000000000004", role: "instructor" },
        params: { courseId: "65b000000000000000000002" },
        query: {},
      },
      res,
      (error) => { throw error; }
    );
  });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, "FORBIDDEN");
});

test("validation errors from the analytics service are mapped to a safe response", async () => {
  const res = makeResponse();
  const error = Object.assign(new Error("from must be on or before to"), { status: 400, code: "INVALID_DATE_RANGE" });
  await withStub("getStudentAnalytics", async () => {
    throw error;
  }, async () => {
    await controller.getStudentSummary(
      { user: { _id: "student-1", role: "student" }, query: {} },
      res,
      (failure) => { throw failure; }
    );
  });

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "INVALID_DATE_RANGE");
});
