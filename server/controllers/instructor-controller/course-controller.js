const Course = require("../../models/Course");
const Enrollment = require("../../models/Enrollment");
const { getPublicationFields } = require("../../services/course-visibility");

const allowedCourseFields = [
  "title", "category", "level", "primaryLanguage", "subtitle", "description",
  "image", "welcomeMessage", "pricing", "objectives", "curriculum", "modules",
  "status", "isPublised",
];

function pickCourseFields(body) {
  return allowedCourseFields.reduce((fields, key) => {
    if (Object.prototype.hasOwnProperty.call(body, key)) fields[key] = body[key];
    return fields;
  }, {});
}

function validateCourseFields(body, status) {
  const details = [];
  if (body.title !== undefined && (typeof body.title !== "string" || body.title.trim().length < 3 || body.title.trim().length > 160)) {
    details.push({ field: "title", message: "Course title must be between 3 and 160 characters" });
  }
  if (body.pricing !== undefined && (!Number.isFinite(Number(body.pricing)) || Number(body.pricing) < 0 || Number(body.pricing) > 1000000)) {
    details.push({ field: "pricing", message: "Pricing must be a non-negative number" });
  }
  if (body.curriculum !== undefined && !Array.isArray(body.curriculum)) {
    details.push({ field: "curriculum", message: "Curriculum must be an array" });
  }
  if (body.modules !== undefined && !Array.isArray(body.modules)) {
    details.push({ field: "modules", message: "Modules must be an array" });
  }
  if (status === "published") {
    for (const field of ["title", "category", "level", "primaryLanguage", "description", "image"]) {
      if (typeof body[field] !== "string" || !body[field].trim()) {
        details.push({ field, message: `${field} is required before publishing` });
      }
    }
    const lessons = Array.isArray(body.modules)
      ? body.modules.flatMap((module) => module?.lessons || [])
      : body.curriculum;
    if (!Array.isArray(lessons) || lessons.length === 0) {
      details.push({ field: "curriculum", message: "At least one lesson is required before publishing" });
    } else if (lessons.some((lesson) => {
      if (!lesson?.title?.trim()) return true;
      if ((lesson.type || "video") === "video") return !lesson.videoUrl?.trim();
      if (lesson.type === "text") return !lesson.content?.trim();
      if (lesson.type === "resource") return !Array.isArray(lesson.resources) || !lesson.resources.length;
      return true;
    })) {
      details.push({ field: "modules", message: "Every lesson needs valid content for its selected type" });
    }
    if (Array.isArray(body.modules) && body.modules.some((module) => !module?.title?.trim() || !Array.isArray(module.lessons))) {
      details.push({ field: "modules", message: "Every module needs a title and lessons array" });
    }
  }
  return details;
}

const addNewCourse = async (req, res) => {
  try {
    const body = pickCourseFields(req.body);
    const publication = getPublicationFields(body);
    const status = publication.status || "draft";
    const details = validateCourseFields(body, status);
    if (details.length) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Course details are invalid", details });
    }
    const courseData = {
      ...body,
      ...publication,
      instructorId: req.user._id,
      instructorName: req.user.userName,
      students: [],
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
    if (e.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: "Course details are invalid",
        details: Object.values(e.errors || {}).map((item) => ({ field: item.path, message: item.message })),
      });
    }
    console.error(JSON.stringify({ event: "course_create_failed", message: e.message }));
    res.status(500).json({ success: false, code: "COURSE_SAVE_FAILED", message: "Course could not be saved" });
  }
};

const getAllCourses = async (req, res) => {
  try {
    const filter = req.user.role === "admin" ? {} : { instructorId: req.user._id };
    const coursesList = await Course.find(filter).select("-students").lean();
    const enrollmentCounts = coursesList.length
      ? await Enrollment.aggregate([
          { $match: { courseId: { $in: coursesList.map((course) => course._id) }, status: { $in: ["active", "completed"] } } },
          { $group: { _id: "$courseId", count: { $sum: 1 } } },
        ])
      : [];
    const countsByCourse = new Map(enrollmentCounts.map((item) => [String(item._id), item.count]));
    const coursesWithCounts = coursesList.map((course) => ({
      ...course,
      enrollmentCount: countsByCourse.get(String(course._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      data: coursesWithCounts,
    });
  } catch (e) {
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
    const updatedCourseData = pickCourseFields(req.body);

    const course = await Course.findById(id);
    if (!course) return res.status(404).json({ success: false, message: "Course not found!" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to update this course" });
    }
    const publication = getPublicationFields(updatedCourseData, course.publishedAt);
    const nextStatus = publication.status || course.status;
    const details = validateCourseFields({ ...course.toObject(), ...updatedCourseData }, nextStatus);
    if (details.length) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Course details are invalid", details });
    }
    if (updatedCourseData.status && !["draft", "published", "archived"].includes(updatedCourseData.status)) {
      return res.status(400).json({ success: false, code: "INVALID_STATUS", message: "Course status must be draft, published, or archived" });
    }
    const transitions = {
      draft: ["draft", "published", "archived"],
      in_review: ["draft", "published", "archived"],
      changes_requested: ["draft", "published", "archived"],
      published: ["draft", "published", "archived"],
      archived: ["draft", "archived"],
    };
    if (updatedCourseData.status && updatedCourseData.status !== course.status &&
        !(transitions[course.status || (course.isPublised ? "published" : "draft")] || []).includes(updatedCourseData.status)) {
      return res.status(409).json({ success: false, code: "INVALID_STATUS_TRANSITION", message: "Course cannot transition directly to that status" });
    }
    const updateData = {
      ...updatedCourseData,
      ...publication,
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
    if (e.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: "Course details are invalid",
        details: Object.values(e.errors || {}).map((item) => ({ field: item.path, message: item.message })),
      });
    }
    console.error(JSON.stringify({ event: "course_update_failed", message: e.message }));
    res.status(500).json({
      success: false,
      code: "COURSE_UPDATE_FAILED",
      message: "Course could not be updated",
    });
  }
};

module.exports = {
  addNewCourse,
  getAllCourses,
  updateCourseByID,
  getCourseDetailsByID,
};
