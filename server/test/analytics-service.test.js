const test = require("node:test");
const assert = require("node:assert/strict");
const analyticsService = require("../services/analytics-service");
const User = require("../models/User");
const Course = require("../models/Course");
const Notification = require("../models/Notification");
const Enrollment = require("../models/Enrollment");
const Order = require("../models/Order");
const LessonProgress = require("../models/LessonProgress");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const {
  parseDateRange,
  parsePagination,
  sumConfirmedRevenue,
  buildDailySeries,
  buildGradeDistribution,
  buildFunnel,
  percentage,
} = require("../services/analytics-service");

test("date-only ranges are interpreted in UTC with an inclusive end of day", () => {
  const range = parseDateRange({ from: "2026-01-01", to: "2026-01-31" });
  assert.equal(range.from.toISOString(), "2026-01-01T00:00:00.000Z");
  assert.equal(range.to.toISOString(), "2026-01-31T23:59:59.999Z");
  assert.equal(range.days, 31);
});

test("default and bounded ranges clamp invalid pagination", () => {
  const range = parseDateRange({}, { defaultDays: 7 });
  assert.equal(range.days, 7);
  assert.equal(range.to.getUTCHours(), 23);
  const pagination = parsePagination({ page: "-4", limit: "900" });
  assert.deepEqual(pagination, { page: 1, limit: 100, skip: 0 });
});

test("invalid, reversed, and oversized date ranges are rejected", () => {
  assert.throws(() => parseDateRange({ from: "not-a-date" }), /valid date/);
  assert.throws(() => parseDateRange({ from: "2026-02-30" }), /valid date/);
  assert.throws(() => parseDateRange({ from: "2026-03-02", to: "2026-03-01" }), /on or before/);
  assert.throws(
    () => parseDateRange({ from: "2024-01-01", to: "2026-01-01" }, { maxDays: 30 }),
    /must not exceed/
  );
});

test("revenue reconciles only confirmed non-refunded orders inside the range", () => {
  const range = parseDateRange({ from: "2026-02-01", to: "2026-02-28" });
  const orders = [
    { orderStatus: "confirmed", coursePricing: "49.50", orderDate: "2026-02-01T12:00:00.000Z" },
    { orderStatus: "confirmed", coursePricing: 10, orderDate: "2026-02-28T23:59:59.000Z" },
    { orderStatus: "pending", coursePricing: 99, orderDate: "2026-02-05T00:00:00.000Z" },
    { orderStatus: "confirmed", paymentStatus: "refunded", coursePricing: 25, orderDate: "2026-02-05T00:00:00.000Z" },
    { orderStatus: "confirmed", coursePricing: 500, orderDate: "2026-03-01T00:00:00.000Z" },
    { orderStatus: "confirmed", coursePricing: "unknown", orderDate: "2026-02-10T00:00:00.000Z" },
    { orderStatus: "confirmed", coursePricing: 1000, orderDate: "invalid-date" },
  ];
  assert.equal(sumConfirmedRevenue(orders, range), 59.5);
});

test("daily trend series uses UTC days and includes zero-count days", () => {
  const range = parseDateRange({ from: "2026-04-01", to: "2026-04-03" });
  const series = buildDailySeries(
    [
      { createdAt: "2026-04-01T23:30:00.000Z" },
      { createdAt: "2026-04-03T01:00:00.000Z" },
      { createdAt: "2026-04-03T02:00:00.000Z" },
    ],
    "createdAt",
    range
  );
  assert.deepEqual(series, [
    { date: "2026-04-01", count: 1 },
    { date: "2026-04-02", count: 0 },
    { date: "2026-04-03", count: 2 },
  ]);
});

test("grade distribution and funnel use consistent definitions", () => {
  assert.deepEqual(buildGradeDistribution([95, 85, 72, 61, 20]), [
    { label: "90-100", count: 1 },
    { label: "80-89", count: 1 },
    { label: "70-79", count: 1 },
    { label: "60-69", count: 1 },
    { label: "below-60", count: 1 },
  ]);
  const funnel = buildFunnel(
    [
      { _id: "e1", courseId: "c1", userId: "u1", status: "active" },
      { _id: "e2", courseId: "c1", userId: "u2", status: "active" },
      { _id: "e3", courseId: "c2", userId: "u3", status: "completed" },
      { _id: "e4", courseId: "c3", userId: "u4", status: "cancelled" },
    ],
    [
      { enrollmentId: "e1", courseId: "c1", viewed: true },
      { enrollmentId: "e3", courseId: "c2", completed: true },
    ]
  );
  assert.deepEqual(funnel, { enrolled: 3, started: 2, completed: 1, completionRate: 33 });
  assert.equal(buildFunnel(
    [
      { _id: "e1", courseId: "c1", userId: "u1", status: "active" },
      { _id: "e2", courseId: "c1", userId: "u2", status: "active" },
    ],
    [{ enrollmentId: "e1", courseId: "c1", viewed: true }]
  ).started, 1);
  assert.equal(percentage(0, 0), 0);
});

test("active learners are distinct users with canonical activity inside the UTC range", () => {
  const range = parseDateRange({ from: "2026-05-01", to: "2026-05-31" });
  assert.equal(analyticsService.countActiveLearners({
    enrollments: [
      { userId: "student-1", createdAt: "2026-05-01T10:00:00.000Z" },
      { userId: "student-2", createdAt: "2026-04-30T23:59:59.999Z" },
    ],
    lessonProgress: [
      { userId: "student-1", updatedAt: "2026-05-05T10:00:00.000Z" },
      { userId: "student-3", updatedAt: "2026-06-01T00:00:00.000Z" },
    ],
    submissions: [
      { studentId: "student-4", submittedAt: "2026-05-31T23:59:59.999Z" },
    ],
    attempts: [
      { studentId: "student-5", status: "in_progress", submittedAt: "2026-05-10T00:00:00.000Z" },
      { studentId: "student-6", status: "submitted", submittedAt: "2026-05-10T00:00:00.000Z" },
    ],
  }, range), 3);
});

test("instructor analytics queries only owned courses and confirmed orders", async () => {
  const instructorId = "65b000000000000000000001";
  const courseId = "65b000000000000000000002";
  let courseQuery = null;
  let orderQuery = null;
  const stubs = [
    [Course, "find", (query) => {
      courseQuery = query;
      return { select: () => ({ lean: async () => ([
        { _id: courseId, title: "Owned", status: "published", pricing: "25.50" },
      ]) }) };
    }],
    [Enrollment, "find", () => ({ lean: async () => [] })],
    [Order, "find", (query) => {
      orderQuery = query;
      return { lean: async () => ([
        {
          courseId,
          orderStatus: "confirmed",
          coursePricing: "25.50",
          orderDate: new Date("2026-05-02T12:00:00.000Z"),
        },
        {
          courseId,
          orderStatus: "confirmed",
          coursePricing: 10,
          orderDate: new Date("2026-05-10T12:00:00.000Z"),
        },
        {
          courseId,
          orderStatus: "pending",
          coursePricing: 999,
          orderDate: new Date("2026-05-10T12:00:00.000Z"),
        },
      ]) };
    }],
    [LessonProgress, "find", () => ({ lean: async () => [] })],
    [Submission, "find", () => ({ select: () => ({ lean: async () => [] }) })],
    [QuizAttempt, "find", () => ({ select: () => ({ lean: async () => [] }) })],
    [Assignment, "find", () => ({ select: () => ({ lean: async () => [] }) })],
    [Quiz, "find", () => ({ select: () => ({ lean: async () => [] }) })],
  ];
  const originals = stubs.map(([object, name]) => [object, name, object[name]]);
  stubs.forEach(([object, name, value]) => { object[name] = value; });

  try {
    const result = await analyticsService.getInstructorAnalytics({
      instructorId,
      query: { from: "2026-05-01", to: "2026-05-31" },
    });
    assert.equal(String(courseQuery.instructorId), instructorId);
    assert.deepEqual(orderQuery.courseId.$in, [courseId]);
    assert.equal(orderQuery.orderStatus, "confirmed");
    assert.deepEqual(orderQuery.orderDate.$gte, parseDateRange({ from: "2026-05-01", to: "2026-05-31" }).from);
    assert.equal(result.summary.confirmedRevenue, 35.5);
    assert.equal(result.summary.courseCount, 1);
  } finally {
    originals.forEach(([object, name, value]) => { object[name] = value; });
  }
});

test("student analytics applies UTC range operators to date-filtered records", async () => {
  const userId = "65b000000000000000000001";
  const courseId = "65b00000000000000000000a";
  const range = parseDateRange({ from: "2026-06-01", to: "2026-06-02" });
  const expected = { $gte: range.from, $lte: range.to };
  let submissionQuery = null;
  let quizAttemptQuery = null;
  let notificationQuery = null;

  const stubs = [
    [Enrollment, "find", () => ({ lean: async () => ([{
      _id: "65b00000000000000000000b",
      userId,
      courseId,
      status: "active",
      createdAt: new Date("2026-06-01T10:00:00.000Z"),
    }]) })],
    [Course, "find", () => ({ select: () => ({ lean: async () => ([{
      _id: courseId,
      title: "UTC Course",
      image: "",
      instructorId: "65b00000000000000000000c",
      status: "published",
      pricing: "0",
    }]) }) })],
    [LessonProgress, "find", () => ({ lean: async () => [] })],
    [Submission, "find", (query) => {
      submissionQuery = query;
      return { select: () => ({ lean: async () => [] }) };
    }],
    [QuizAttempt, "find", (query) => {
      quizAttemptQuery = query;
      return { select: () => ({ lean: async () => [] }) };
    }],
    [Notification, "find", (query) => {
      notificationQuery = query;
      return { select: () => ({ lean: async () => [] }) };
    }],
    [Notification, "countDocuments", async () => 0],
    [Assignment, "find", () => ({ select: () => ({ lean: async () => [] }) })],
    [Quiz, "find", () => ({ select: () => ({ lean: async () => [] }) })],
  ];
  const originals = stubs.map(([object, name]) => [object, name, object[name]]);
  stubs.forEach(([object, name, value]) => { object[name] = value; });

  try {
    const result = await analyticsService.getStudentAnalytics({
      userId,
      query: { from: "2026-06-01", to: "2026-06-02" },
    });

    test("platform analytics reports range active learners and enrollment-bound funnel", async () => {
      const range = parseDateRange({ from: "2026-07-01", to: "2026-07-31" });
      const enrollments = [
        { _id: "e1", userId: "u1", courseId: "c1", status: "active", createdAt: new Date("2026-07-02T00:00:00Z") },
        { _id: "e2", userId: "u2", courseId: "c1", status: "completed", createdAt: new Date("2026-06-02T00:00:00Z") },
      ];
      const orders = [
        { orderStatus: "confirmed", paymentStatus: "paid", coursePricing: "20", orderDate: new Date("2026-07-02T00:00:00Z") },
        { orderStatus: "confirmed", paymentStatus: "refunded", coursePricing: "10", orderDate: new Date("2026-07-03T00:00:00Z") },
      ];
      const rangeProgress = [{ userId: "u1", enrollmentId: "e1", courseId: "c1", updatedAt: new Date("2026-07-05T00:00:00Z") }];
      const startedProgress = [{ enrollmentId: "e1", viewed: true }];
      const stubs = [
        [User, "aggregate", async (pipeline) => pipeline[0].$group._id === "$role" ? [{ _id: "student", count: 2 }] : [{ _id: "active", count: 2 }]],
        [Course, "aggregate", async () => [{ _id: "published", count: 1 }]],
        [Enrollment, "find", () => ({ lean: async () => enrollments })],
        [Order, "find", (query) => {
          assert.equal(query.orderStatus, "confirmed");
          assert.deepEqual(query.orderDate, { $gte: range.from, $lte: range.to });
          return { lean: async () => orders };
        }],
        [Submission, "find", () => ({ select: () => ({ lean: async () => [
          { studentId: "u2", status: "submitted", submittedAt: new Date("2026-07-06T00:00:00Z") },
        ] }) })],
        [QuizAttempt, "find", () => ({ select: () => ({ lean: async () => [
          { studentId: "u1", status: "submitted", submittedAt: new Date("2026-07-07T00:00:00Z") },
        ] }) })],
        [User, "countDocuments", async () => 2],
        [Course, "countDocuments", async () => 1],
        [LessonProgress, "find", (query) => ({
          select: () => ({ lean: async () => query.updatedAt ? rangeProgress : startedProgress }),
        })],
      ];
      const originals = stubs.map(([object, name]) => [object, name, object[name]]);
      stubs.forEach(([object, name, value]) => { object[name] = value; });

      try {
        const result = await analyticsService.getPlatformAnalytics({
          query: { from: "2026-07-01", to: "2026-07-31" },
        });
        assert.equal(result.summary.activeLearners, 2);
        assert.equal(result.summary.confirmedOrders, 1);
        assert.equal(result.summary.confirmedRevenue, 20);
        assert.deepEqual(result.completionFunnel, {
          enrolled: 2,
          started: 1,
          completed: 1,
          completionRate: 50,
        });
      } finally {
        originals.forEach(([object, name, value]) => { object[name] = value; });
      }
    });
    assert.equal(String(submissionQuery.studentId), userId);
    assert.equal(String(quizAttemptQuery.studentId), userId);
    assert.deepEqual(notificationQuery.createdAt, expected);
    assert.equal(result.range.from, "2026-06-01T00:00:00.000Z");
    assert.equal(result.range.to, "2026-06-02T23:59:59.999Z");
    assert.equal(result.summary.activeLearner, true);
  } finally {
    originals.forEach(([object, name, value]) => { object[name] = value; });
  }
});
