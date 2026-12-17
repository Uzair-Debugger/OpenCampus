const Course = require("../../models/Course");
const { getPublicationFields } = require("../../services/course-visibility");

const addNewCourse = async (req, res) => {
  try {
    const courseData = {
      ...req.body,
      ...getPublicationFields(req.body),
      instructorId: req.user._id,
      instructorName: req.user.userName,
    };
    const newlyCreatedCourse = new Course(courseData);
    const saveCourse = await newlyCreatedCourse.save();

    if (saveCourse) {
      res.status(201).json({
        success: true,
        message: "Course saved successfully",
        data: saveCourse,
      });
    }
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

const getAllCourses = async (req, res) => {
  try {
    const filter = req.user.role === "admin" ? {} : { instructorId: req.user._id };
    const coursesList = await Course.find(filter);

    res.status(200).json({
      success: true,
      data: coursesList,
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

const getCourseDetailsByID = async (req, res) => {
  try {
    const { id } = req.params;
    const courseDetails = await Course.findById(id);

    if (!courseDetails) {
      return res.status(404).json({
        success: false,
        message: "Course not found!",
      });
    }
    if (req.user.role !== "admin" && String(courseDetails.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to view this course" });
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

const updateCourseByID = async (req, res) => {
  try {
    const { id } = req.params;
    const updatedCourseData = req.body;

    const course = await Course.findById(id);
    if (!course) return res.status(404).json({ success: false, message: "Course not found!" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to update this course" });
    }
    const updateData = {
      ...updatedCourseData,
      ...getPublicationFields(updatedCourseData, course.publishedAt),
      instructorId: course.instructorId,
    };
    const updatedCourse = await Course.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });

    if (!updatedCourse) {
      return res.status(404).json({
        success: false,
        message: "Course not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Course updated successfully",
      data: updatedCourse,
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
  addNewCourse,
  getAllCourses,
  updateCourseByID,
  getCourseDetailsByID,
};
