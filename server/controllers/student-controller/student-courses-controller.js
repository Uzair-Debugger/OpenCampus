const LessonProgress = require("../../models/LessonProgress");
const { courseLessonStats } = require("../../services/course-content");
const Enrollment = require("../../models/Enrollment");
const Course = require("../../models/Course");

const getCoursesByStudentId = async (req, res) => {
  try {
    const studentId = req.user._id;
    const enrollments = await Enrollment.find({
      userId: studentId,
      status: { $in: ["active", "completed"] },
    }).sort({ purchaseDate: -1 });
    const [courses, progress] = await Promise.all([
      Course.find({ _id: { $in: enrollments.map(item => item.courseId) } })
        .select("title instructorName instructorId category image modules.lessons._id curriculum._id").lean(),
      LessonProgress.find({ userId: studentId, enrollmentId: { $in: enrollments.map(item => item._id) } })
        .select("enrollmentId lessonId completed updatedAt").sort({ updatedAt: -1 }).lean(),
    ]);
    const byEnrollment = new Map();
    for (const row of progress) {
      const key = String(row.enrollmentId);
      if (!byEnrollment.has(key)) byEnrollment.set(key, []);
      byEnrollment.get(key).push(row);
    }
    const courseMap = new Map(courses.map((course) => [String(course._id), course]));
    const data = enrollments.map((enrollment) => {
      const course = courseMap.get(String(enrollment.courseId));
      if (!course) return null;
      const records = byEnrollment.get(String(enrollment._id)) || [];
      return {
        ...courseLessonStats(course, records),
        status: enrollment.status,
        lastStudied: records[0]?.updatedAt || null,
        category: course.category,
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
