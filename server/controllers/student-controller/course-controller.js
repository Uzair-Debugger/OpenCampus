const Course = require("../../models/Course");
const StudentCourses = require("../../models/StudentCourses");
const Enrollment = require("../../models/Enrollment");
const mongoose = require("mongoose");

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
    let filters = { $or: [{ status: "published" }, { status: { $exists: false }, isPublised: true }] };
    if (String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { subtitle: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
    }
    if (category.length) {
      filters.category = { $in: category.split(",") };
    }
    if (level.length) {
      filters.level = { $in: level.split(",") };
    }
    if (primaryLanguage.length) {
      filters.primaryLanguage = { $in: primaryLanguage.split(",") };
    }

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
      data: coursesList,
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
    const courseDetails = course && (course.isPublised ||
      course.status === "published" ||
      (req.user && req.user.role === "admin") ||
      (req.user && String(course.instructorId) === String(req.user._id)));

    if (!courseDetails) {
      return res.status(404).json({
        success: false,
        message: "No course details found",
        data: null,
      });
    }

    res.status(200).json({
      success: true,
      data: courseDetails,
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
