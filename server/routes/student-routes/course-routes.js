const express = require("express");
const {
  getStudentViewCourseDetails,
  getAllStudentViewCourses,
  checkCoursePurchaseInfo,
} = require("../../controllers/student-controller/course-controller");
const router = express.Router();
const authenticate = require("../../middleware/auth-middleware");
const { validateObjectIdParam } = require("../../middleware/validation");

router.get("/get", getAllStudentViewCourses);
router.get("/get/details/:id", validateObjectIdParam("id"), getStudentViewCourseDetails);
router.get("/purchase-info/:id", authenticate, validateObjectIdParam("id"), checkCoursePurchaseInfo);

module.exports = router;
