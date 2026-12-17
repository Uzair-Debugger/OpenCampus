const express = require("express");
const {
  getCoursesByStudentId,
} = require("../../controllers/student-controller/student-courses-controller");

const router = express.Router();
const authenticate = require("../../middleware/auth-middleware");
const { authorize } = require("../../middleware/auth-middleware");
router.use(authenticate, authorize("student", "admin"));

router.get("/get", getCoursesByStudentId);

module.exports = router;
