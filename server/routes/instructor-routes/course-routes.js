const express = require("express");
const {
  addNewCourse,
  getAllCourses,
  getCourseDetailsByID,
  updateCourseByID,
} = require("../../controllers/instructor-controller/course-controller");
const router = express.Router();
const authenticate = require("../../middleware/auth-middleware");
const { authorize } = require("../../middleware/auth-middleware");
const { validateObjectIdParam } = require("../../middleware/validation");

router.use(authenticate, authorize("instructor", "admin"));
router.get("/roster", async (req, res, next) => {
  try {
    const Course = require("../../models/Course");
    const Enrollment = require("../../models/Enrollment");
    const LessonProgress = require("../../models/LessonProgress");
    const { courseLessonStats } = require("../../services/course-content");
    const courses = await Course.find({ instructorId: req.user._id })
      .select("title modules.lessons._id curriculum._id")
      .lean();
    const ids = courses.map((c) => c._id);
    const [enrollments, progress] = await Promise.all([
      Enrollment.find({
        courseId: { $in: ids },
        status: { $in: ["active", "completed"] },
      })
        .populate("userId", "userName userEmail")
        .lean(),
      LessonProgress.find({ courseId: { $in: ids } })
        .select("enrollmentId lessonId completed updatedAt")
        .sort({ updatedAt: -1 })
        .lean(),
    ]);
    const byCourse = new Map(courses.map((c) => [String(c._id), c]));
    const grouped = new Map();
    for (const p of progress) {
      const key = String(p.enrollmentId);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(p);
    }
    res.json({
      success: true,
      data: enrollments
        .filter((e) => e.userId)
        .map((e) => {
          const course = byCourse.get(String(e.courseId)),
            lessons = grouped.get(String(e._id)) || [];
          return {
            id: e._id,
            courseId: e.courseId,
            title: course.title,
            name: e.userId.userName,
            email: e.userId.userEmail,
            status: e.status,
            lastActive: lessons[0]?.updatedAt,
            ...courseLessonStats(course, lessons),
          };
        }),
    });
  } catch (err) {
    next(err);
  }
});
router.post("/add", addNewCourse);
router.get("/get", getAllCourses);
router.get(
  "/get/details/:id",
  validateObjectIdParam("id"),
  getCourseDetailsByID,
);
router.put("/update/:id", validateObjectIdParam("id"), updateCourseByID);
router.delete("/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const Course = require("../../models/Course");
    const course = await Course.findById(req.params.id);
    if (!course)
      return res
        .status(404)
        .json({ success: false, message: "Course not found" });
    if (
      req.user.role !== "admin" &&
      String(course.instructorId) !== String(req.user._id)
    ) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Not authorized to delete this course",
        });
    }
    if (
      await require("../../models/Enrollment").exists({ courseId: course._id })
    )
      return res
        .status(409)
        .json({
          success: false,
          message: "This course has enrollment history. Archive it instead.",
        });
    await course.deleteOne();
    res.json({ success: true, message: "Course deleted" });
  } catch (error) {
    next(error);
  }
});

router.get(
  "/:id/modules",
  validateObjectIdParam("id"),
  async (req, res, next) => {
    try {
      const Course = require("../../models/Course");
      const course = await Course.findById(req.params.id);
      if (!course)
        return res
          .status(404)
          .json({
            success: false,
            code: "NOT_FOUND",
            message: "Course not found",
          });
      if (
        req.user.role !== "admin" &&
        String(course.instructorId) !== String(req.user._id)
      ) {
        return res
          .status(403)
          .json({
            success: false,
            code: "FORBIDDEN",
            message: "Not authorized to view this course structure",
          });
      }
      res.json({ success: true, data: course.modules || [] });
    } catch (error) {
      next(error);
    }
  },
);

router.put(
  "/:id/modules",
  validateObjectIdParam("id"),
  async (req, res, next) => {
    try {
      const Course = require("../../models/Course");
      const course = await Course.findById(req.params.id);
      if (!course)
        return res
          .status(404)
          .json({
            success: false,
            code: "NOT_FOUND",
            message: "Course not found",
          });
      if (
        req.user.role !== "admin" &&
        String(course.instructorId) !== String(req.user._id)
      ) {
        return res
          .status(403)
          .json({
            success: false,
            code: "FORBIDDEN",
            message: "Not authorized to update this course structure",
          });
      }
      if (!Array.isArray(req.body.modules)) {
        return res
          .status(400)
          .json({
            success: false,
            code: "VALIDATION_ERROR",
            message: "Modules must be an array",
          });
      }
      course.modules = req.body.modules;
      await course.save();
      res.json({
        success: true,
        data: course.modules,
        message: "Course structure updated",
      });
    } catch (error) {
      next(error);
    }
  },
);

module.exports = router;
