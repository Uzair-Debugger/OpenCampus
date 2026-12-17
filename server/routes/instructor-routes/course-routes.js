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
router.post("/add", addNewCourse);
router.get("/get", getAllCourses);
router.get("/get/details/:id", validateObjectIdParam("id"), getCourseDetailsByID);
router.put("/update/:id", validateObjectIdParam("id"), updateCourseByID);
router.delete("/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const Course = require("../../models/Course");
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this course" });
    }
    await course.deleteOne();
    res.json({ success: true, message: "Course deleted" });
  } catch (error) { next(error); }
});

router.get("/:id/modules", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const Course = require("../../models/Course");
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Course not found" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Not authorized to view this course structure" });
    }
    res.json({ success: true, data: course.modules || [] });
  } catch (error) { next(error); }
});

router.put("/:id/modules", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const Course = require("../../models/Course");
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Course not found" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Not authorized to update this course structure" });
    }
    if (!Array.isArray(req.body.modules)) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Modules must be an array" });
    }
    course.modules = req.body.modules;
    await course.save();
    res.json({ success: true, data: course.modules, message: "Course structure updated" });
  } catch (error) { next(error); }
});

module.exports = router;
