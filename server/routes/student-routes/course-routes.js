const express = require("express");
const {
  getStudentViewCourseDetails,
  getAllStudentViewCourses,
  checkCoursePurchaseInfo,
} = require("../../controllers/student-controller/course-controller");
const router = express.Router();
const authenticate = require("../../middleware/auth-middleware");
const { authorize } = require("../../middleware/auth-middleware");
const Course = require("../../models/Course");
const Enrollment = require("../../models/Enrollment");
const optionalAuthenticate = require("../../middleware/optional-auth");
const { isPublicCourse } = require("../../services/course-visibility");
const { validateObjectIdParam } = require("../../middleware/validation");

router.get("/get", getAllStudentViewCourses);
router.get("/get/details/:id", optionalAuthenticate, validateObjectIdParam("id"), getStudentViewCourseDetails);
router.get("/purchase-info/:id", authenticate, validateObjectIdParam("id"), checkCoursePurchaseInfo);
router.post("/enroll/:id", authenticate, authorize("student"), validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!isPublicCourse(course)) {
      return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Published course not found" });
    }
    if (Number(course.pricing || 0) > 0) {
      return res.status(400).json({ success: false, code: "PAYMENT_REQUIRED", message: "This course requires payment" });
    }
    const enrollment = await Enrollment.findOneAndUpdate(
      { userId: req.user._id, courseId: course._id },
      { $setOnInsert: {
        userId: req.user._id,
        courseId: course._id,
        status: "active",
        source: "free",
        purchaseDate: new Date(),
        accessGrantedAt: new Date(),
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(200).json({ success: true, data: enrollment, message: "Course enrollment confirmed" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
