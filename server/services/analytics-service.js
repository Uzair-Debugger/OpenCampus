const User = require("../models/User");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const Order = require("../models/Order");
const LessonProgress = require("../models/LessonProgress");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const Notification = require("../models/Notification");
const { flattenCourseLessons } = require("./course-content");
const { isAssignmentComplete, isQuizComplete } = require("./completion-rules");

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_ENROLLMENT_STATUSES = ["active", "completed"];

function rangeError(message, code = "INVALID_DATE_RANGE") {
  return Object.assign(new Error(message), { status: 400, code });
}

function startOfUtcDay(value) {
  const date = new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function endOfUtcDay(value) {
  const date = new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

function parseDateInput(value, fieldName) {
  if (value === undefined || value === null || value === "") return null;
  // Date-only strings are intentionally interpreted in UTC, never local time.
  const dateOnly = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const parsed = dateOnly ? new Date(`${value}T00:00:00.000Z`) : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw rangeError(`${fieldName} must be a valid date`);
  }
  if (dateOnly && (
    parsed.getUTCFullYear() !== Number(dateOnly[1]) ||
    parsed.getUTCMonth() + 1 !== Number(dateOnly[2]) ||
    parsed.getUTCDate() !== Number(dateOnly[3])
  )) {
    throw rangeError(`${fieldName} must be a valid date`);
  }
  return parsed;
}

function parseDateRange(query = {}, { maxDays = 366, defaultDays = 30 } = {}) {
  const requestedFrom = parseDateInput(query.from, "from");
  const requestedTo = parseDateInput(query.to, "to");

  const to = requestedTo ? endOfUtcDay(requestedTo) : endOfUtcDay(new Date());
  const from = requestedFrom
    ? startOfUtcDay(requestedFrom)
    : startOfUtcDay(to.getTime() - (defaultDays - 1) * DAY_MS);

  if (from > to) throw rangeError("from must be on or before to");
  const days = Math.floor((endOfUtcDay(to) - startOfUtcDay(from)) / DAY_MS) + 1;
  if (days > maxDays) {
    throw rangeError(`Date range must not exceed ${maxDays} days`, "RANGE_TOO_LARGE");
  }
  return { from, to, days };
}

function parsePagination(query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const requestedLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, requestedLimit));
  return { page, limit, skip: (page - 1) * limit };
}

function inRange(range) {
  return { $gte: range.from, $lte: range.to };
}

function dateIsInRange(value, range) {
  const date = new Date(value || 0);
  return !Number.isNaN(date.getTime()) && date >= range.from && date <= range.to;
}

function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// Revenue is derived only from confirmed Orders, never from Course.students.
function sumConfirmedRevenue(orders = [], range = null) {
  return (Array.isArray(orders) ? orders : []).reduce((total, order) => {
    if (order.orderStatus !== "confirmed" || order.paymentStatus === "refunded") return total;
    const orderedAt = new Date(order.orderDate || order.createdAt || 0);
    if (Number.isNaN(orderedAt.getTime())) return total;
    if (range && (orderedAt < range.from || orderedAt > range.to)) return total;
    return total + Math.max(0, asNumber(order.coursePricing));
  }, 0);
}

function dayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function buildDailySeries(items = [], dateField, range) {
  const counts = new Map();
  (Array.isArray(items) ? items : []).forEach((item) => {
    const key = dayKey(item?.[dateField] || item?.createdAt);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  });
  const series = [];
  const cursor = startOfUtcDay(range.from);
  const last = startOfUtcDay(range.to);
  while (cursor <= last) {
    const key = cursor.toISOString().slice(0, 10);
    series.push({ date: key, count: counts.get(key) || 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return series;
}

function percentage(part, total) {
  if (!total) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
}

function buildGradeDistribution(scores = []) {
  const buckets = [
    { label: "90-100", min: 90, count: 0 },
    { label: "80-89", min: 80, count: 0 },
    { label: "70-79", min: 70, count: 0 },
    { label: "60-69", min: 60, count: 0 },
    { label: "below-60", min: 0, count: 0 },
  ];
  scores.forEach((raw) => {
    const score = asNumber(raw);
    const bucket = buckets.find((item) => score >= item.min) || buckets[buckets.length - 1];
    bucket.count += 1;
  });
  return buckets.map(({ min, ...rest }) => rest);
}

function excludeCancelled(enrollments = []) {
  return enrollments.filter((item) => ACTIVE_ENROLLMENT_STATUSES.includes(item.status));
}

function buildFunnel(enrollments = [], lessonProgress = []) {
  const active = excludeCancelled(enrollments);
  const startedEnrollments = new Set(
    lessonProgress
      .filter((item) => item.viewed || item.completed)
      .map((item) => String(item.enrollmentId))
  );
  const completed = active.filter((item) => item.status === "completed").length;
  return {
    enrolled: active.length,
    started: active.filter((item) => startedEnrollments.has(String(item._id))).length,
    completed,
    completionRate: percentage(completed, active.length),
  };
}

function countActiveLearners({ enrollments = [], lessonProgress = [], submissions = [], attempts = [] }, range) {
  const activeUsers = new Set();
  const addUserInRange = (userId, timestamp) => {
    const time = new Date(timestamp || 0);
    if (userId && !Number.isNaN(time.getTime()) && time >= range.from && time <= range.to) {
      activeUsers.add(String(userId));
    }
  };

  enrollments.forEach((item) => addUserInRange(item.userId, item.createdAt));
  lessonProgress.forEach((item) => addUserInRange(item.userId, item.updatedAt || item.dateViewed));
  submissions.forEach((item) => addUserInRange(item.studentId, item.submittedAt));
  attempts.forEach((item) => {
    if (item.status === "submitted") addUserInRange(item.studentId, item.submittedAt);
  });
  return activeUsers.size;
}

function paginate(items, pagination) {
  const all = Array.isArray(items) ? items : [];
  return {
    items: all.slice(pagination.skip, pagination.skip + pagination.limit),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: all.length,
      pages: Math.ceil(all.length / pagination.limit),
    },
  };
}

async function getCourseMap(courseIds) {
  if (!courseIds.length) return new Map();
  const courses = await Course.find({ _id: { $in: courseIds } })
    .select("title image instructorId instructorName status pricing")
    .lean();
  return new Map(courses.map((course) => [String(course._id), course]));
}

function courseLessonStats(course, progressForCourse) {
  const lessons = flattenCourseLessons(course || {});
  const completedLessonIds = new Set(
    progressForCourse.filter((item) => item.completed).map((item) => String(item.lessonId))
  );
  const completed = lessons.filter((lesson) => completedLessonIds.has(String(lesson._id))).length;
  return {
    lessonsRequired: lessons.length,
    lessonsCompleted: completed,
    percentComplete: percentage(completed, lessons.length),
    lessons,
  };
}

async function getStudentAnalytics({ userId, query = {} }) {
  const range = parseDateRange(query);
  const pagination = parsePagination(query);

  const enrollments = await Enrollment.find({ userId, status: { $ne: "cancelled" } }).lean();
  const active = excludeCancelled(enrollments);
  const courseIds = active.map((item) => item.courseId);

  const [courses, lessonProgress, submissions, attempts, notifications, unreadNotifications] = await Promise.all([
    getCourseMap(courseIds),
    LessonProgress.find({ userId, courseId: { $in: courseIds } }).lean(),
    Submission.find({ studentId: userId, courseId: { $in: courseIds } }).select("assignmentId courseId status score submittedAt gradedAt").lean(),
    QuizAttempt.find({ studentId: userId, courseId: { $in: courseIds } }).select("quizId courseId status score maxScore submittedAt").lean(),
    Notification.find({ userId, createdAt: inRange(range) }).select("title type createdAt sourceType").lean(),
    Notification.countDocuments({ userId, readAt: { $exists: false } }),
  ]);
  const submissionsInRange = submissions.filter((item) => {
    const at = new Date(item.submittedAt || 0);
    return at >= range.from && at <= range.to;
  });
  const attemptsInRange = attempts.filter((item) => {
    const at = new Date(item.submittedAt || 0);
    return at >= range.from && at <= range.to;
  });

  const progressByCourse = new Map();
  lessonProgress.forEach((item) => {
    const key = String(item.courseId);
    if (!progressByCourse.has(key)) progressByCourse.set(key, []);
    progressByCourse.get(key).push(item);
  });

  const courseOverview = active.map((enrollment) => {
    const course = courses.get(String(enrollment.courseId));
    const stats = courseLessonStats(course, progressByCourse.get(String(enrollment.courseId)) || []);
    const latest = (progressByCourse.get(String(enrollment.courseId)) || [])
      .slice()
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))[0];
    return {
      courseId: enrollment.courseId,
      title: course?.title || "Unavailable course",
      image: course?.image || "",
      status: enrollment.status,
      enrolledAt: enrollment.createdAt,
      completedAt: enrollment.completedAt || null,
      percentComplete: stats.percentComplete,
      lessonsCompleted: stats.lessonsCompleted,
      lessonsRequired: stats.lessonsRequired,
      lastLessonId: latest?.lessonId || null,
      lastPositionSeconds: latest?.positionSeconds || 0,
    };
  });

  const continueLearning = courseOverview
    .filter((item) => item.status !== "completed")
    .sort((a, b) => new Date(b.enrolledAt || 0) - new Date(a.enrolledAt || 0));

  const assignments = await Assignment.find({ courseId: { $in: courseIds } })
    .select("title courseId dueAt maxScore").lean();
  const quizzes = await Quiz.find({ courseId: { $in: courseIds } })
    .select("title courseId dueAt passPercent").lean();
  const gradedSubmissions = submissionsInRange.filter((item) => item.status === "graded" && item.score !== undefined);
  const submittedAttempts = attemptsInRange.filter((item) => item.status === "submitted");
  const assignmentMaxScores = new Map(assignments.map((item) => [String(item._id), asNumber(item.maxScore) || 100]));
  const gradePercentages = gradedSubmissions.map((item) =>
    (asNumber(item.score) / (assignmentMaxScores.get(String(item.assignmentId)) || 100)) * 100
  );
  const now = new Date();
  const completedAssignmentIds = new Set(
    assignments.filter((item) => isAssignmentComplete(item, submissions)).map((item) => String(item._id))
  );
  const completedQuizIds = new Set(
    quizzes.filter((item) => isQuizComplete(item, attempts)).map((item) => String(item._id))
  );
  const deadlines = [
    ...assignments.filter((item) =>
      item.dueAt && new Date(item.dueAt) > now && !completedAssignmentIds.has(String(item._id))
    )
      .map((item) => ({ type: "assignment", id: item._id, courseId: item.courseId, title: item.title, dueAt: item.dueAt })),
    ...quizzes.filter((item) =>
      item.dueAt && new Date(item.dueAt) > now && !completedQuizIds.has(String(item._id))
    )
      .map((item) => ({ type: "quiz", id: item._id, courseId: item.courseId, title: item.title, dueAt: item.dueAt })),
  ].sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt)).slice(0, 10);

  const submittedAssignmentIds = new Set(submissionsInRange.map((item) => String(item.assignmentId)));
  const recentActivity = [
    ...enrollments.filter((item) => {
      const at = new Date(item.createdAt || 0);
      return at >= range.from && at <= range.to;
    }).map((item) => ({ type: "enrolled", courseId: item.courseId, at: item.createdAt })),
    ...lessonProgress.filter((item) => {
      const at = new Date(item.updatedAt || item.dateViewed || 0);
      return item.completed && at >= range.from && at <= range.to;
    }).map((item) => ({ type: "lesson_completed", courseId: item.courseId, at: item.updatedAt || item.dateViewed })),
    ...submissionsInRange.map((item) => ({ type: "submission", courseId: item.courseId, at: item.submittedAt })),
    ...submittedAttempts.map((item) => ({ type: "quiz_attempt", courseId: item.courseId, at: item.submittedAt })),
    ...notifications.map((item) => ({ type: "notification", title: item.title, at: item.createdAt })),
  ]
    .map((event) => ({
      ...event,
      title: event.title || courses.get(String(event.courseId))?.title || "Course activity",
    }))
    .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString(), days: range.days },
    summary: {
      enrolled: active.length,
      inProgress: active.filter((item) => item.status === "active").length,
      completed: active.filter((item) => item.status === "completed").length,
      lessonsCompleted: [...progressByCourse.values()]
        .reduce((total, list) => total + list.filter((item) => item.completed).length, 0),
      assignmentsSubmitted: submittedAssignmentIds.size,
      assignmentsGraded: gradedSubmissions.length,
      quizAttempts: submittedAttempts.length,
      averageGrade: gradePercentages.length
        ? Math.round(gradePercentages.reduce((total, score) => total + score, 0) / gradePercentages.length)
        : null,
      activeLearner: countActiveLearners({ enrollments, lessonProgress, submissions, attempts }, range) > 0,
      unreadNotifications,
    },
    completionFunnel: buildFunnel(enrollments, lessonProgress),
    courseOverview: paginate(courseOverview, pagination),
    continueLearning: paginate(continueLearning, { ...pagination, limit: Math.min(pagination.limit, 5) }),
    assessmentOverview: {
      assignmentsTotal: assignments.length,
      assignmentsPending: assignments.filter((item) => !completedAssignmentIds.has(String(item._id))).length,
      assignmentsGraded: submissions.filter((item) => item.status === "graded" && item.score !== undefined).length,
      quizzesTotal: quizzes.length,
      quizAttempts: attemptsInRange.filter((item) => item.status === "submitted").length,
      deadlines,
    },
    recentActivity: paginate(recentActivity, { ...pagination, limit: Math.min(pagination.limit, 10) }),
  };
}

async function getInstructorAnalytics({ instructorId, query = {} }) {
  const range = parseDateRange(query);
  const pagination = parsePagination(query);

  const courses = await Course.find({ instructorId }).select("title status pricing instructorId").lean();
  const courseIds = courses.map((course) => course._id);
  const [enrollments, orders, lessonProgress, submissions, attempts, assignments, quizzes] = await Promise.all([
    Enrollment.find({ courseId: { $in: courseIds } }).lean(),
    // Order.courseId is stored as a string; scope by owned course IDs only.
    Order.find({
      courseId: { $in: courseIds.map(String) },
      orderStatus: "confirmed",
      orderDate: inRange(range),
    }).lean(),
    LessonProgress.find({ courseId: { $in: courseIds } }).lean(),
    Submission.find({ courseId: { $in: courseIds } }).select("courseId studentId assignmentId status score submittedAt").lean(),
    QuizAttempt.find({ courseId: { $in: courseIds } }).select("courseId studentId quizId status score maxScore submittedAt").lean(),
    Assignment.find({ courseId: { $in: courseIds } }).select("courseId title maxScore dueAt").lean(),
    Quiz.find({ courseId: { $in: courseIds } }).select("courseId title dueAt").lean(),
  ]);

  const activeEnrollments = excludeCancelled(enrollments);
  const revenue = sumConfirmedRevenue(orders, range);
  const courseMap = new Map(courses.map((course) => [String(course._id), course]));
  const submissionsInRange = submissions.filter((item) => dateIsInRange(item.submittedAt, range));
  const attemptsInRange = attempts.filter((item) =>
    item.status === "submitted" && dateIsInRange(item.submittedAt, range)
  );
  const gradedScores = submissionsInRange
    .filter((item) => item.status === "graded")
    .map((item) => {
      const assignment = assignments.find((entry) => String(entry._id) === String(item.assignmentId));
      const max = asNumber(assignment?.maxScore) || 100;
      return (asNumber(item.score) / max) * 100;
    });
  const quizScores = attemptsInRange
    .filter((item) => asNumber(item.maxScore) > 0)
    .map((item) => (asNumber(item.score) / asNumber(item.maxScore)) * 100);

  const coursePerformance = courses.map((course) => {
    const courseEnrollments = activeEnrollments.filter((item) => String(item.courseId) === String(course._id));
    const completed = courseEnrollments.filter((item) => item.status === "completed").length;
    return {
      courseId: course._id,
      title: course.title,
      status: course.status,
      enrollmentCount: courseEnrollments.length,
      uniqueStudents: new Set(courseEnrollments.map((item) => String(item.userId))).size,
      completed,
      completionRate: percentage(completed, courseEnrollments.length),
      submissionBacklog: submissions.filter(
        (item) => String(item.courseId) === String(course._id) && item.status === "submitted"
      ).length,
      confirmedRevenue: sumConfirmedRevenue(
        orders.filter((order) => String(order.courseId) === String(course._id)),
        range
      ),
    };
  });

  const backlogItems = submissions
    .filter((item) => item.status === "submitted")
    .map((item) => ({
      submissionId: item._id,
      courseId: item.courseId,
      courseTitle: courseMap.get(String(item.courseId))?.title || "Course",
      assignmentTitle: assignments.find((entry) => String(entry._id) === String(item.assignmentId))?.title || "Assignment",
      submittedAt: item.submittedAt,
    }))
    .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));

  const rangeEnrollments = enrollments.filter((item) => {
    const at = new Date(item.createdAt || 0);
    return at >= range.from && at <= range.to;
  });
  const rangeSubmissions = submissions.filter((item) => {
    const at = new Date(item.submittedAt || 0);
    return at >= range.from && at <= range.to;
  });

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString(), days: range.days },
    summary: {
      courseCount: courses.length,
      publishedCourseCount: courses.filter((course) => course.status === "published").length,
      uniqueStudents: new Set(activeEnrollments.map((item) => String(item.userId))).size,
      enrollmentCount: activeEnrollments.length,
      activeEnrollments: activeEnrollments.filter((item) => item.status === "active").length,
      completedEnrollments: activeEnrollments.filter((item) => item.status === "completed").length,
      activeLearners: countActiveLearners({ enrollments, lessonProgress, submissions, attempts }, range),
      confirmedRevenue: Number(revenue.toFixed(2)),
      submissionBacklog: backlogItems.length,
      assignmentCount: assignments.length,
      quizCount: quizzes.length,
      gradedSubmissions: gradedScores.length,
      quizAttempts: attemptsInRange.length,
    },
    completionFunnel: buildFunnel(enrollments, lessonProgress),
    gradeDistribution: buildGradeDistribution([...gradedScores, ...quizScores]),
    coursePerformance: paginate(coursePerformance, pagination),
    submissionBacklog: paginate(backlogItems, { ...pagination, limit: Math.min(pagination.limit, 10) }),
    engagement: {
      lessonProgressRecords: lessonProgress.length,
      lessonsCompleted: lessonProgress.filter((item) => item.completed).length,
      submissionsInRange: rangeSubmissions.length,
      quizAttemptsInRange: attemptsInRange.length,
    },
    trends: {
      enrollments: buildDailySeries(rangeEnrollments, "createdAt", range),
      orders: buildDailySeries(orders, "orderDate", range),
      completions: buildDailySeries(
        activeEnrollments.filter((item) => item.completedAt), "completedAt", range
      ),
      submissions: buildDailySeries(rangeSubmissions, "submittedAt", range),
    },
  };
}

async function getPlatformAnalytics({ query = {} }) {
  const range = parseDateRange(query);
  const pagination = parsePagination(query);

  const [roleAgg, statusAgg, courseStatusAgg, enrollments, orders, submissions, attempts, users, courses, rangeLessonProgress, startedLessonProgress] = await Promise.all([
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    User.aggregate([{ $group: { _id: { $cond: ["$isActive", "active", "disabled"] }, count: { $sum: 1 } } }]),
    Course.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Enrollment.find().lean(),
    Order.find({ orderStatus: "confirmed", orderDate: inRange(range) }).lean(),
    Submission.find({ submittedAt: inRange(range) }).select("courseId studentId status submittedAt").lean(),
    QuizAttempt.find({ submittedAt: inRange(range) }).select("courseId studentId status submittedAt").lean(),
    User.countDocuments(),
    Course.countDocuments(),
    LessonProgress.find({ updatedAt: inRange(range) }).select("userId courseId updatedAt dateViewed").lean(),
    LessonProgress.find({ $or: [{ viewed: true }, { completed: true }] }).select("enrollmentId viewed completed").lean(),
  ]);

  const activeEnrollments = excludeCancelled(enrollments);
  const revenue = sumConfirmedRevenue(orders, range);
  const rangeEnrollments = enrollments.filter((item) => {
    const at = new Date(item.createdAt || 0);
    return at >= range.from && at <= range.to;
  });
  const completions = activeEnrollments.filter((item) => item.status === "completed" && item.completedAt);
  const recentEnrollments = rangeEnrollments
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .map((item) => ({
      enrollmentId: item._id,
      courseId: item.courseId,
      status: item.status,
      source: item.source,
      createdAt: item.createdAt,
    }));

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString(), days: range.days },
    summary: {
      users,
      courses,
      enabledInstructors: roleAgg.find((item) => item._id === "instructor")?.count || 0,
      enrollmentCount: activeEnrollments.length,
      activeEnrollments: activeEnrollments.filter((item) => item.status === "active").length,
      completedEnrollments: activeEnrollments.filter((item) => item.status === "completed").length,
      cancelledEnrollments: enrollments.filter((item) => item.status === "cancelled").length,
      confirmedOrders: orders.filter((item) => item.paymentStatus !== "refunded").length,
      confirmedRevenue: Number(revenue.toFixed(2)),
      pendingSubmissions: submissions.filter((item) => item.status === "submitted").length,
      gradedSubmissions: submissions.filter((item) => item.status === "graded").length,
      quizAttempts: attempts.filter((item) => item.status === "submitted").length,
      activeLearners: countActiveLearners({
        enrollments: rangeEnrollments,
        lessonProgress: rangeLessonProgress,
        submissions,
        attempts,
      }, range),
    },
    userRoleCounts: roleAgg,
    userStatusCounts: statusAgg,
    courseStatusCounts: courseStatusAgg,
    completionFunnel: buildFunnel(enrollments, startedLessonProgress),
    trends: {
      enrollments: buildDailySeries(rangeEnrollments, "createdAt", range),
      orders: buildDailySeries(orders, "orderDate", range),
      completions: buildDailySeries(completions, "completedAt", range),
      submissions: buildDailySeries(submissions, "submittedAt", range),
    },
    recentEnrollments: paginate(recentEnrollments, pagination),
  };
}

async function getCourseAnalytics({ courseId, query = {} }) {
  const range = parseDateRange(query);
  const pagination = parsePagination(query);
  const course = await Course.findById(courseId).select("title image instructorId status pricing").lean();
  if (!course) return null;

  const [enrollments, orders, lessonProgress, submissions, attempts, assignments, quizzes] = await Promise.all([
    Enrollment.find({ courseId }).lean(),
    Order.find({ courseId: String(courseId), orderStatus: "confirmed", orderDate: inRange(range) }).lean(),
    LessonProgress.find({ courseId }).lean(),
    Submission.find({ courseId }).select("status score assignmentId submittedAt").lean(),
    QuizAttempt.find({ courseId }).select("status score maxScore submittedAt").lean(),
    Assignment.find({ courseId }).select("title maxScore dueAt").lean(),
    Quiz.find({ courseId }).select("title dueAt").lean(),
  ]);
  const active = excludeCancelled(enrollments);
  const submissionsInRange = submissions.filter((item) => dateIsInRange(item.submittedAt, range));
  const attemptsInRange = attempts.filter((item) =>
    item.status === "submitted" && dateIsInRange(item.submittedAt, range)
  );
  const gradedScores = submissionsInRange
    .filter((item) => item.status === "graded")
    .map((item) => {
      const assignment = assignments.find((entry) => String(entry._id) === String(item.assignmentId));
      return (asNumber(item.score) / (asNumber(assignment?.maxScore) || 100)) * 100;
    });
  const quizScores = attemptsInRange
    .filter((item) => asNumber(item.maxScore) > 0)
    .map((item) => (asNumber(item.score) / asNumber(item.maxScore)) * 100);

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString(), days: range.days },
    course: {
      _id: course._id,
      title: course.title,
      image: course.image,
      status: course.status,
      instructorId: course.instructorId,
    },
    summary: {
      enrollmentCount: active.length,
      activeEnrollments: active.filter((item) => item.status === "active").length,
      completedEnrollments: active.filter((item) => item.status === "completed").length,
      uniqueStudents: new Set(active.map((item) => String(item.userId))).size,
      activeLearners: countActiveLearners({ enrollments, lessonProgress, submissions, attempts }, range),
      confirmedRevenue: Number(sumConfirmedRevenue(orders, range).toFixed(2)),
      submissionBacklog: submissions.filter((item) => item.status === "submitted").length,
      submissionCount: submissions.length,
      assignmentCount: assignments.length,
      quizCount: quizzes.length,
      quizAttemptCount: attempts.filter((item) => item.status === "submitted").length,
      gradedSubmissions: gradedScores.length,
    },
    completionFunnel: buildFunnel(enrollments, lessonProgress),
    gradeDistribution: buildGradeDistribution([...gradedScores, ...quizScores]),
    enrollments: paginate(
      active.map((item) => ({
        enrollmentId: item._id,
        status: item.status,
        source: item.source,
        enrolledAt: item.createdAt,
      })),
      pagination
    ),
  };
}

module.exports = {
  parseDateRange,
  parsePagination,
  sumConfirmedRevenue,
  buildDailySeries,
  buildGradeDistribution,
  buildFunnel,
  countActiveLearners,
  percentage,
  getStudentAnalytics,
  getInstructorAnalytics,
  getPlatformAnalytics,
  getCourseAnalytics,
};
