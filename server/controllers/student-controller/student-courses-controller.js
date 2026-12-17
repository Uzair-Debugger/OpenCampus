const StudentCourses = require("../../models/StudentCourses");
const Enrollment = require("../../models/Enrollment");
const Course = require("../../models/Course");

const getCoursesByStudentId = async (req, res) => {
  try {
    const studentId = req.user._id;
    const enrollments = await Enrollment.find({
      userId: studentId,
      status: { $in: ["active", "completed"] },
    }).sort({ purchaseDate: -1 });
    const courses = await Course.find({
      _id: { $in: enrollments.map((item) => item.courseId) },
    });
    const courseMap = new Map(courses.map((course) => [String(course._id), course]));
    const data = enrollments.map((enrollment) => {
      const course = courseMap.get(String(enrollment.courseId));
      if (!course) return null;
      return {
        courseId: String(course._id),
        title: course.title,
        instructorId: String(course.instructorId),
        instructorName: course.instructorName,
        dateOfPurchase: enrollment.purchaseDate,
        courseImage: course.image,
        source: enrollment.source,
      };
    }).filter(Boolean);

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

module.exports = { getCoursesByStudentId };
