const Course = require("../../models/Course");
const Enrollment = require("../../models/Enrollment");
const { getPublicationFields } = require("../../services/course-visibility");
const { recordAuditEvent } = require("../../services/audit-service");
const { createNotification } = require("../../services/notification-service");
const { syncCourseResourceVisibility } = require("../../services/ai/ai-service");

const allowedCourseFields = [
  "title", "category", "level", "primaryLanguage", "subtitle", "description",
  "image", "welcomeMessage", "pricing", "isFree", "objectives", "curriculum", "modules",
  "status", "isPublised",
];

const INSTRUCTOR_STATUSES = ["draft", "in_review", "archived"];

function pickCourseFields(body) {
  return allowedCourseFields.reduce((fields, key) => {
    if (Object.prototype.hasOwnProperty.call(body, key)) fields[key] = body[key];
    return fields;
  }, {});
}

function normalizeStatus(course) {
  if (course?.status) return course.status;
  return course?.isPublised ? "published" : "draft";
}

function normalizePricing(body) {
  const isFree = body.isFree === true || body.isFree === "free" || body.isFree === "true";
  if (isFree) {
    body.isFree = true;
    body.pricing = 0;
  } else if (body.isFree === "paid" || body.isFree === "false") {
    body.isFree = false;
  }
  if (body.pricing !== undefined && body.pricing !== "") body.pricing = Number(body.pricing);
  if (body.pricing === 0) body.isFree = true;
  return body;
}

function validateCourseFields(body, status) {
  const details = [];
  if (body.title !== undefined && (typeof body.title !== "string" || body.title.trim().length < 3 || body.title.trim().length > 160)) {
    details.push({ field: "title", message: "Course title must be between 3 and 160 characters" });
  }
  if (body.pricing !== undefined && (!Number.isFinite(Number(body.pricing)) || Number(body.pricing) < 0 || Number(body.pricing) > 1000000)) {
    details.push({ field: "pricing", message: "Pricing must be a non-negative number" });
  }
  if (body.isFree === false && Number(body.pricing || 0) <= 0) {
    details.push({ field: "pricing", message: "Paid courses must have a price greater than 0" });
  }
  if (body.curriculum !== undefined && !Array.isArray(body.curriculum)) {
    details.push({ field: "curriculum", message: "Curriculum must be an array" });
  }
  if (body.modules !== undefined && !Array.isArray(body.modules)) {
    details.push({ field: "modules", message: "Modules must be an array" });
  }
  const needsPublishContent = status === "published" || status === "in_review";
  if (needsPublishContent) {
    for (const field of ["title", "category", "level", "primaryLanguage", "description", "image"]) {
      if (typeof body[field] !== "string" || !body[field].trim()) {
        details.push({ field, message: `${field} is required before submitting for review` });
      }
    }
    const lessons = Array.isArray(body.modules)
      ? body.modules.flatMap((module) => module?.lessons || [])
      : body.curriculum;
    if (!Array.isArray(lessons) || lessons.length === 0) {
      details.push({ field: "curriculum", message: "At least one lesson is required before submitting for review" });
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
    const body = normalizePricing(pickCourseFields(req.body));
    const requestedStatus = body.status || "draft";
    if (!["draft", "in_review"].includes(requestedStatus)) {
      return res.status(400).json({ success: false, code: "INVALID_STATUS", message: "New courses can only be created as draft or in_review" });
    }
    const publication = getPublicationFields({ status: requestedStatus });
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
    if (status === "in_review") {
      courseData.moderation = { submittedAt: new Date(), submittedBy: req.user._id, action: "submitted", reviewReason: "" };
    }
    const newlyCreatedCourse = new Course(courseData);
    const saveCourse = await newlyCreatedCourse.save();
    if (saveCourse && status === "in_review") {
      await recordAuditEvent({ actor: req.user, action: "course.submitted", targetType: "course", targetId: saveCourse._id, summary: `Course submitted for review (${saveCourse.title || saveCourse._id})`, metadata: { from: "draft", to: "in_review" } });
    }
    if (saveCourse) {
      res.status(201).json({ success: true, message: "Course saved successfully", data: saveCourse });
    }
  } catch (e) {
    if (e.name === "ValidationError") {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Course details are invalid", details: Object.values(e.errors || {}).map((item) => ({ field: item.path, message: item.message })) });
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
    const coursesWithCounts = coursesList.map((course) => ({ ...course, enrollmentCount: countsByCourse.get(String(course._id)) || 0 }));
    res.status(200).json({ success: true, data: coursesWithCounts });
  } catch (e) {
    res.status(500).json({ success: false, message: "Some error occured!" });
  }
};

const getCourseDetailsByID = async (req, res) => {
  try {
    const { id } = req.params;
    const courseDetails = await Course.findById(id);
    if (!courseDetails) return res.status(404).json({ success: false, message: "Course not found!" });
    if (req.user.role !== "admin" && String(courseDetails.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to view this course" });
    }
    res.status(200).json({ success: true, data: courseDetails });
  } catch (e) {
    console.log(e);
    res.status(500).json({ success: false, message: "Some error occured!" });
  }
};

const updateCourseByID = async (req, res) => {
  try {
    const { id } = req.params;
    const updatedCourseData = normalizePricing(pickCourseFields(req.body));
    const course = await Course.findById(id);
    if (!course) return res.status(404).json({ success: false, message: "Course not found!" });
    if (req.user.role !== "admin" && String(course.instructorId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized to update this course" });
    }

    const currentStatus = normalizeStatus(course);
    let requestedStatus = updatedCourseData.status;
    if (requestedStatus === "published" && req.user.role !== "admin") {
      return res.status(403).json({ success: false, code: "ADMIN_APPROVAL_REQUIRED", message: "Only an admin can publish a course" });
    }
    if (requestedStatus && req.user.role !== "admin" && !INSTRUCTOR_STATUSES.includes(requestedStatus)) {
      return res.status(400).json({ success: false, code: "INVALID_STATUS", message: "Course status must be draft, in_review, or archived" });
    }

    const targetStatus = requestedStatus || currentStatus;
    const transitions = {
      draft: ["draft", "in_review", "archived"],
      in_review: ["in_review", "draft", "archived"],
      changes_requested: ["changes_requested", "in_review", "draft", "archived"],
      published: ["published", "draft", "archived"],
      archived: ["archived", "draft"],
    };
    const allowedTransitions = transitions[currentStatus] || ["draft"];
    if (targetStatus !== currentStatus && !allowedTransitions.includes(targetStatus)) {
      return res.status(409).json({ success: false, code: "INVALID_STATUS_TRANSITION", message: `Course cannot transition from ${currentStatus} to ${targetStatus}` });
    }

    const publication = getPublicationFields({ ...updatedCourseData, status: targetStatus }, course.publishedAt);
    const nextStatus = publication.status || targetStatus;
    const details = validateCourseFields({ ...course.toObject(), ...updatedCourseData }, nextStatus);
    if (details.length) {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Course details are invalid", details });
    }

    const updateData = { ...updatedCourseData, ...publication, instructorId: course.instructorId };
    if (nextStatus === "in_review" && currentStatus !== "in_review") {
      updateData.moderation = {
        ...(course.moderation?.toObject ? course.moderation.toObject() : course.moderation),
        submittedAt: new Date(),
        submittedBy: req.user._id,
        action: "submitted",
        reviewReason: "",
      };
    }
    if (nextStatus === "draft" && currentStatus !== "draft") {
      updateData.moderation = {
        ...(course.moderation?.toObject ? course.moderation.toObject() : course.moderation),
        action: "draft",
      };
    }

    const updatedCourse = await Course.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });
    if (!updatedCourse) return res.status(404).json({ success: false, message: "Course not found!" });
    await syncCourseResourceVisibility(updatedCourse._id, nextStatus === "published").catch(() => {});

    if (nextStatus !== currentStatus) {
      await recordAuditEvent({
        actor: req.user,
        action: nextStatus === "in_review" ? "course.submitted" : `course.status_changed`,
        targetType: "course",
        targetId: updatedCourse._id,
        summary: `Course status changed to ${nextStatus}`,
        metadata: { from: currentStatus, to: nextStatus },
      });
      if (nextStatus === "in_review") {
        // notify instructor confirmation (and admins can see queue)
        await createNotification({
          userId: course.instructorId,
          title: "Course submitted for review",
          message: `"${updatedCourse.title || "Untitled course"}" was submitted for admin review.`,
          type: "info",
          link: "/instructor",
          sourceType: "course",
          sourceId: updatedCourse._id,
          metadata: { from: currentStatus, to: nextStatus },
        });
      }
    }

    res.status(200).json({ success: true, message: "Course updated successfully", data: updatedCourse });
  } catch (e) {
    if (e.name === "ValidationError") {
      return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Course details are invalid", details: Object.values(e.errors || {}).map((item) => ({ field: item.path, message: item.message })) });
    }
    console.error(JSON.stringify({ event: "course_update_failed", message: e.message }));
    res.status(500).json({ success: false, code: "COURSE_UPDATE_FAILED", message: "Course could not be updated" });
  }
};

module.exports = { addNewCourse, getAllCourses, updateCourseByID, getCourseDetailsByID };
