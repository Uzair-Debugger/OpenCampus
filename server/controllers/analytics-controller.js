const mongoose = require("mongoose");
const analyticsService = require("../services/analytics-service");

function controller(name, handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error?.status && error?.code) {
        return res.status(error.status).json({
          success: false,
          code: error.code,
          message: error.message,
          ...(error.details?.length ? { details: error.details } : {}),
        });
      }
      console.error(JSON.stringify({ level: "error", event: "analytics_error", controller: name, message: error.message }));
      next(error);
    }
  };
}

const getStudentSummary = controller("student", async (req, res) => {
  const data = await analyticsService.getStudentAnalytics({ userId: req.user._id, query: req.query });
  res.json({ success: true, data });
});

const getInstructorSummary = controller("instructor", async (req, res) => {
  // Instructors can only see their own courses. Admins may explicitly request
  // another instructor's aggregate, never a student's private records.
  let instructorId = req.user._id;
  if (req.user.role === "admin" && req.query.instructorId) {
    if (!mongoose.isValidObjectId(req.query.instructorId)) {
      return res.status(400).json({ success: false, code: "INVALID_ID", message: "Invalid instructorId" });
    }
    instructorId = req.query.instructorId;
  }
  const data = await analyticsService.getInstructorAnalytics({ instructorId, query: req.query });
  res.json({ success: true, data });
});

const getPlatformSummary = controller("platform", async (req, res) => {
  const data = await analyticsService.getPlatformAnalytics({ query: req.query });
  res.json({ success: true, data });
});

const getCourseSummary = controller("course", async (req, res) => {
  const { courseId } = req.params;
  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ success: false, code: "INVALID_ID", message: "Invalid course id" });
  }
  const data = await analyticsService.getCourseAnalytics({ courseId, query: req.query });
  if (!data) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Course not found" });
  const isOwner = String(data.course.instructorId) === String(req.user._id);
  if (!isOwner && req.user.role !== "admin") {
    return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Not authorized to view course analytics" });
  }
  res.json({ success: true, data });
});

module.exports = {
  getStudentSummary,
  getInstructorSummary,
  getPlatformSummary,
  getCourseSummary,
};
