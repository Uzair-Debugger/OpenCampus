const Course = require("../../models/Course");
const Enrollment = require("../../models/Enrollment");
const { buildPublishedCourseFilter, isPublicCourse } = require("../../services/course-visibility");
const { presentCourseForStudent } = require("../../services/course-content");

const getAllStudentViewCourses = async (req, res) => {
  try {
    const {
      category = [],
      level = [],
      primaryLanguage = [],
      sortBy = "price-lowtohigh",
      page = 1,
      limit = 12,
      search = "",
    } = req.query;
    const pageNumber = Math.max(Number(page) || 1, 1);
    const limitNumber = Math.min(Math.max(Number(limit) || 12, 1), 50);
    const filters = buildPublishedCourseFilter({
      category,
      level,
      primaryLanguage,
      search,
    });

    let sortParam = {};
    switch (sortBy) {
      case "price-lowtohigh":
        sortParam.pricing = 1;

        break;
      case "price-hightolow":
        sortParam.pricing = -1;

        break;
      case "title-atoz":
        sortParam.title = 1;

        break;
      case "title-ztoa":
        sortParam.title = -1;

        break;

      default:
        sortParam.pricing = 1;
        break;
    }

    const [coursesList, total] = await Promise.all([
      Course.find(filters).sort(sortParam).skip((pageNumber - 1) * limitNumber).limit(limitNumber),
      Course.countDocuments(filters),
    ]);

    res.status(200).json({
      success: true,
      data: coursesList.map((course) => presentCourseForStudent(course, false)),
      meta: { page: pageNumber, limit: limitNumber, total, pages: Math.ceil(total / limitNumber) },
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

const getStudentViewCourseDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const course = await Course.findById(id);
    const ownerOrAdmin = Boolean(course && req.user && (
      req.user.role === "admin" ||
      String(course.instructorId) === String(req.user._id)
    ));
    const enrolled = Boolean(course && req.user && await Enrollment.exists({
      userId: req.user._id,
      courseId: course._id,
      status: { $in: ["active", "completed"] },
    }));
    const canViewCourse = Boolean(course && (isPublicCourse(course) || ownerOrAdmin));

    if (!canViewCourse) {
      return res.status(404).json({
        success: false,
        message: "No course details found",
        data: null,
      });
    }

    res.status(200).json({
      success: true,
      data: presentCourseForStudent(course, ownerOrAdmin || enrolled),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

const checkCoursePurchaseInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const studentId = req.user._id;
    const enrollment = await Enrollment.findOne({
      userId: studentId,
      courseId: id,
      status: { $in: ["active", "completed"] },
    });
    const ifStudentAlreadyBoughtCurrentCourse = Boolean(enrollment);
    res.status(200).json({
      success: true,
      data: ifStudentAlreadyBoughtCurrentCourse,
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

module.exports = {
  getAllStudentViewCourses,
  getStudentViewCourseDetails,
  checkCoursePurchaseInfo,
};
