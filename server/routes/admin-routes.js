const express = require("express");
const mongoose = require("mongoose");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const User = require("../models/User");
const Course = require("../models/Course");
const Order = require("../models/Order");
const Enrollment = require("../models/Enrollment");
const Category = require("../models/Category");
const Review = require("../models/Review");
const AuditEvent = require("../models/AuditEvent");
const CourseDiscussionThread = require("../models/CourseDiscussionThread");
const CourseDiscussionMessage = require("../models/CourseDiscussionMessage");
const { validateObjectIdParam } = require("../middleware/validation");
const { errorResponse } = require("../middleware/http-middleware");
const { recordAuditEvent } = require("../services/audit-service");
const { createNotification } = require("../services/notification-service");
const { getPublicationFields } = require("../services/course-visibility");
const { syncCourseResourceVisibility } = require("../services/ai/ai-service");
const analyticsController = require("../controllers/analytics-controller");

const router = express.Router();
router.use(authenticate, authorize("admin"));

const USER_SORTS = {
  createdAt_desc: { createdAt: -1 },
  createdAt_asc: { createdAt: 1 },
  name_asc: { userName: 1 },
  name_desc: { userName: -1 },
  email_asc: { userEmail: 1 },
};

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function ensureNotLastAdmin(targetUser, nextRole, nextIsActive) {
  const removingAdmin =
    targetUser.role === "admin" &&
    ((nextRole !== undefined && nextRole !== "admin") || nextIsActive === false);
  if (!removingAdmin) return null;
  const adminCount = await User.countDocuments({ role: "admin", isActive: true });
  if (adminCount <= 1) {
    return { status: 409, code: "LAST_ADMIN", message: "Cannot remove or disable the last active admin" };
  }
  return null;
}

const COURSE_TRANSITIONS = {
  draft: ["in_review", "archived"],
  in_review: ["published", "changes_requested", "draft", "archived"],
  changes_requested: ["in_review", "draft", "archived"],
  published: ["archived", "changes_requested"],
  archived: ["draft"],
};

function normalizeCourseStatus(course) {
  if (course.status) return course.status;
  return course.isPublised ? "published" : "draft";
}

// Phase 4 platform analytics uses canonical records and bounded UTC date ranges.
router.get("/analytics", analyticsController.getPlatformSummary);

router.get("/dashboard", async (req, res, next) => {
  try {
    const [users, courseAgg, orders, pendingCourses, reportedReviews, reportedThreads] = await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Course.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Order.find({ orderStatus: "confirmed" }).select("coursePricing"),
      Course.countDocuments({ status: "in_review" }),
      Review.countDocuments({ status: "reported" }),
      CourseDiscussionThread.countDocuments({ status: "reported" }),
    ]);
    const revenue = orders.reduce((sum, order) => sum + Number(order.coursePricing || 0), 0);
    res.json({
      success: true,
      data: {
        roleCounts: users,
        courseCount: courseAgg.reduce((sum, item) => sum + item.count, 0),
        courseStatusCounts: courseAgg,
        pendingCourses,
        reportedReviews,
        reportedThreads,
        orderCount: orders.length,
        revenue,
      },
    });
  } catch (error) { next(error); }
});

router.get("/users", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const search = String(req.query.search || "").trim();
    const role = String(req.query.role || "").trim();
    const status = String(req.query.status || "").trim();
    const sort = USER_SORTS[String(req.query.sort || "createdAt_desc")] || USER_SORTS.createdAt_desc;

    const filter = {};
    if (search) {
      filter.$or = [
        { userName: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        { userEmail: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      ];
    }
    if (["student", "instructor", "admin"].includes(role)) filter.role = role;
    if (status === "active") filter.isActive = true;
    if (status === "disabled") filter.isActive = false;

    const [items, total] = await Promise.all([
      User.find(filter).select("-password").sort(sort).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit), limit } });
  } catch (error) { next(error); }
});

router.patch("/users/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return errorResponse(res, 404, "NOT_FOUND", "User not found");

    const allowed = {};
    if (req.body.role !== undefined) {
      if (!["student", "instructor", "admin"].includes(req.body.role)) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "Role is not allowed");
      }
      allowed.role = req.body.role;
    }
    if (req.body.isActive !== undefined) {
      if (typeof req.body.isActive !== "boolean") {
        return errorResponse(res, 400, "VALIDATION_ERROR", "isActive must be a boolean");
      }
      allowed.isActive = req.body.isActive;
    }
    if (req.body.instructorVerified !== undefined) {
      if (typeof req.body.instructorVerified !== "boolean") {
        return errorResponse(res, 400, "VALIDATION_ERROR", "instructorVerified must be a boolean");
      }
      if ((allowed.role || target.role) !== "instructor" && req.body.instructorVerified === true) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "Only instructor accounts can be verified");
      }
      allowed.instructorVerified = req.body.instructorVerified;
    }
    if (req.body.instructorVerificationNote !== undefined) {
      if (typeof req.body.instructorVerificationNote !== "string" || req.body.instructorVerificationNote.length > 500) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "Verification note is invalid");
      }
      allowed.instructorVerificationNote = req.body.instructorVerificationNote.trim();
    }

    if (!Object.keys(allowed).length) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "No valid user fields supplied");
    }
    if (String(target._id) === String(req.user._id) && allowed.isActive === false) {
      return errorResponse(res, 409, "SELF_DISABLE_FORBIDDEN", "You cannot disable your own admin account");
    }
    if (String(target._id) === String(req.user._id) && allowed.role && allowed.role !== "admin") {
      return errorResponse(res, 409, "SELF_ROLE_CHANGE_FORBIDDEN", "You cannot demote your own admin account");
    }
    const lastAdminError = await ensureNotLastAdmin(target, allowed.role, allowed.isActive);
    if (lastAdminError) return errorResponse(res, lastAdminError.status, lastAdminError.code, lastAdminError.message);

    const before = { role: target.role, isActive: target.isActive, instructorVerified: target.instructorVerified };
    Object.assign(target, allowed);
    await target.save();

    const changes = {};
    for (const key of Object.keys(allowed)) {
      if (before[key] !== target[key]) changes[key] = { from: before[key], to: target[key] };
    }
    if (Object.keys(changes).length) {
      await recordAuditEvent({
        actor: req.user,
        action: "user.updated",
        targetType: "user",
        targetId: target._id,
        summary: `Updated user ${target.userEmail}`,
        metadata: { changes },
      });
      if (changes.role || changes.isActive) {
        await createNotification({
          userId: target._id,
          title: "Account status updated",
          message: changes.isActive
            ? (changes.isActive.to === false ? "Your account has been disabled by an administrator." : "Your account has been re-enabled.")
            : `Your account role was changed to ${target.role}.`,
          type: changes.isActive?.to === false ? "warning" : "info",
          sourceType: "user",
          sourceId: target._id,
          metadata: { changes },
          email: { subject: "Your LMS account was updated", text: "An administrator updated your account status or role. Sign in for details." },
        });
      }
    }

    const safeUser = target.toObject();
    delete safeUser.password;
    res.json({ success: true, data: safeUser });
  } catch (error) { next(error); }
});

router.get("/instructors", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const search = String(req.query.search || "").trim();
    const filter = { role: "instructor" };
    if (search) {
      filter.$or = [
        { userName: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        { userEmail: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      ];
    }
    if (req.query.verified === "true") filter.instructorVerified = true;
    if (req.query.verified === "false") filter.instructorVerified = false;
    const [items, total] = await Promise.all([
      User.find(filter).select("-password").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

router.get("/courses", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const status = String(req.query.status || "").trim();
    const search = String(req.query.search || "").trim();
    const filter = {};
    if (["draft", "in_review", "changes_requested", "published", "archived"].includes(status)) filter.status = status;
    if (search) filter.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const [items, total] = await Promise.all([
      Course.find(filter).select("-curriculum -modules -students").sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).populate("instructorId", "userName userEmail instructorVerified"),
      Course.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

router.get("/courses/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id).populate("instructorId", "userName userEmail instructorVerified role");
    if (!course) return errorResponse(res, 404, "NOT_FOUND", "Course not found");
    const enrollmentCount = await Enrollment.countDocuments({ courseId: course._id, status: { $in: ["active", "completed"] } });
    res.json({ success: true, data: { ...course.toObject(), enrollmentCount } });
  } catch (error) { next(error); }
});

router.patch("/courses/:id/moderation", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return errorResponse(res, 404, "NOT_FOUND", "Course not found");

    const action = String(req.body.action || "").trim();
    const reason = String(req.body.reason || "").trim();
    if (reason.length > 2000) return errorResponse(res, 400, "VALIDATION_ERROR", "Reason is too long");
    const allowedActions = ["approve", "reject", "request_changes", "archive", "restore_draft"];
    if (!allowedActions.includes(action)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Moderation action is invalid");
    }
    if ((action === "reject" || action === "request_changes") && !reason) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "A reason is required for this action");
    }

    const current = normalizeCourseStatus(course);
    const targetByAction = {
      approve: "published",
      reject: "draft",
      request_changes: "changes_requested",
      archive: "archived",
      restore_draft: "draft",
    };
    const nextStatus = targetByAction[action];
    const allowed = COURSE_TRANSITIONS[current] || [];
    if (!allowed.includes(nextStatus)) {
      return errorResponse(res, 409, "INVALID_STATUS_TRANSITION", `Cannot ${action} a course in ${current} status`);
    }

    if (nextStatus === "published") {
      // Ensure minimum publishable content before approval.
      const hasTitle = typeof course.title === "string" && course.title.trim();
      const hasDesc = typeof course.description === "string" && course.description.trim();
      const lessons = Array.isArray(course.modules) ? course.modules.flatMap((m) => m?.lessons || []) : (course.curriculum || []);
      if (!hasTitle || !hasDesc || !lessons.length) {
        return errorResponse(res, 409, "COURSE_NOT_READY", "Course is missing required content for publication");
      }
    }

    const publication = getPublicationFields({ status: nextStatus }, course.publishedAt);
    course.status = publication.status || nextStatus;
    course.isPublised = publication.isPublised;
    course.publishedAt = publication.publishedAt;
    course.moderation = {
      ...(course.moderation?.toObject ? course.moderation.toObject() : course.moderation),
      submittedAt: course.moderation?.submittedAt,
      submittedBy: course.moderation?.submittedBy,
      reviewedAt: new Date(),
      reviewedBy: req.user._id,
      reviewReason: reason,
      action,
    };
    await course.save();
    await syncCourseResourceVisibility(course._id, course.status === "published").catch(() => {});

    await recordAuditEvent({
      actor: req.user,
      action: `course.${action}`,
      targetType: "course",
      targetId: course._id,
      summary: `Course ${action} (${course.title || course._id})`,
      reason,
      metadata: { from: current, to: course.status },
    });

    await createNotification({
      userId: course.instructorId,
      title: "Course moderation update",
      message: `Your course "${course.title || "Untitled course"}" was ${action.replace("_", " ")}.${reason ? ` Reason: ${reason}` : ""}`,
      type: action === "approve" ? "success" : action === "archive" ? "warning" : "info",
      link: "/instructor",
      sourceType: "course",
      sourceId: course._id,
      metadata: { action, from: current, to: course.status, reason },
      email: { subject: "Course moderation update", text: `Your course "${course.title || "Untitled"}" status changed to ${course.status}.` },
    });

    res.json({ success: true, data: course });
  } catch (error) { next(error); }
});

// Compatibility endpoint - maps to moderation state machine.
router.patch("/courses/:id/publish", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return errorResponse(res, 404, "NOT_FOUND", "Course not found");
    const desired = req.body.published === true ? "published" : "draft";
    const current = normalizeCourseStatus(course);
    const action = desired === "published" ? "approve" : "restore_draft";
    const allowed = COURSE_TRANSITIONS[current] || [];
    // allow admin direct publish from draft as a convenience but still audited
    const canDirectPublish = desired === "published" && ["draft", "in_review", "changes_requested"].includes(current);
    const canDirectDraft = desired === "draft" && ["published", "archived", "in_review", "changes_requested", "draft"].includes(current);
    if (!(canDirectPublish || canDirectDraft)) {
      return errorResponse(res, 409, "INVALID_STATUS_TRANSITION", `Cannot change course from ${current} to ${desired}`);
    }
    if (desired === "published") {
      const hasTitle = typeof course.title === "string" && course.title.trim();
      const hasDesc = typeof course.description === "string" && course.description.trim();
      const lessons = Array.isArray(course.modules) ? course.modules.flatMap((m) => m?.lessons || []) : (course.curriculum || []);
      if (!hasTitle || !hasDesc || !lessons.length) {
        return errorResponse(res, 409, "COURSE_NOT_READY", "Course is missing required content for publication");
      }
    }
    const publication = getPublicationFields({ status: desired }, course.publishedAt);
    course.status = publication.status;
    course.isPublised = publication.isPublised;
    course.publishedAt = publication.publishedAt;
    course.moderation = {
      ...(course.moderation?.toObject ? course.moderation.toObject() : course.moderation),
      reviewedAt: new Date(),
      reviewedBy: req.user._id,
      reviewReason: String(req.body.reason || "").trim(),
      action,
    };
    await course.save();
    await syncCourseResourceVisibility(course._id, course.status === "published").catch(() => {});
    await recordAuditEvent({
      actor: req.user,
      action: desired === "published" ? "course.published" : "course.unpublished",
      targetType: "course",
      targetId: course._id,
      summary: `Course ${desired === "published" ? "published" : "moved to draft"} by admin`,
      reason: String(req.body.reason || ""),
      metadata: { from: current, to: course.status },
    });
    await createNotification({
      userId: course.instructorId,
      title: "Course status updated",
      message: `Your course "${course.title || "Untitled course"}" is now ${course.status}.`,
      type: desired === "published" ? "success" : "info",
      link: "/instructor",
      sourceType: "course",
      sourceId: course._id,
      metadata: { from: current, to: course.status },
    });
    res.json({ success: true, data: course });
  } catch (error) { next(error); }
});

router.get("/categories", async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const filter = includeInactive ? {} : { isActive: true };
    const items = await Category.find(filter).sort({ name: 1 });
    res.json({ success: true, data: items });
  } catch (error) { next(error); }
});

router.post("/categories", async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();
    if (name.length < 2 || name.length > 80) return errorResponse(res, 400, "VALIDATION_ERROR", "Category name must be 2-80 characters");
    if (description.length > 500) return errorResponse(res, 400, "VALIDATION_ERROR", "Description is too long");
    const slug = slugify(req.body.slug || name);
    if (!slug) return errorResponse(res, 400, "VALIDATION_ERROR", "Category slug is invalid");
    const exists = await Category.findOne({ slug });
    if (exists) return errorResponse(res, 409, "CONFLICT", "Category slug already exists");
    const category = await Category.create({ name, slug, description, isActive: req.body.isActive !== false, createdBy: req.user._id, updatedBy: req.user._id });
    await recordAuditEvent({ actor: req.user, action: "category.created", targetType: "category", targetId: category._id, summary: `Created category ${category.name}` });
    res.status(201).json({ success: true, data: category });
  } catch (error) { next(error); }
});

router.patch("/categories/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return errorResponse(res, 404, "NOT_FOUND", "Category not found");
    if (req.body.name !== undefined) {
      const name = String(req.body.name || "").trim();
      if (name.length < 2 || name.length > 80) return errorResponse(res, 400, "VALIDATION_ERROR", "Category name must be 2-80 characters");
      category.name = name;
    }
    if (req.body.slug !== undefined) {
      const slug = slugify(req.body.slug);
      if (!slug) return errorResponse(res, 400, "VALIDATION_ERROR", "Category slug is invalid");
      const exists = await Category.findOne({ slug, _id: { $ne: category._id } });
      if (exists) return errorResponse(res, 409, "CONFLICT", "Category slug already exists");
      category.slug = slug;
    }
    if (req.body.description !== undefined) {
      const description = String(req.body.description || "").trim();
      if (description.length > 500) return errorResponse(res, 400, "VALIDATION_ERROR", "Description is too long");
      category.description = description;
    }
    if (req.body.isActive !== undefined) {
      if (typeof req.body.isActive !== "boolean") return errorResponse(res, 400, "VALIDATION_ERROR", "isActive must be a boolean");
      category.isActive = req.body.isActive;
    }
    category.updatedBy = req.user._id;
    await category.save();
    await recordAuditEvent({ actor: req.user, action: "category.updated", targetType: "category", targetId: category._id, summary: `Updated category ${category.name}` });
    res.json({ success: true, data: category });
  } catch (error) { next(error); }
});

router.delete("/categories/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return errorResponse(res, 404, "NOT_FOUND", "Category not found");
    category.isActive = false;
    category.updatedBy = req.user._id;
    await category.save();
    await recordAuditEvent({ actor: req.user, action: "category.disabled", targetType: "category", targetId: category._id, summary: `Disabled category ${category.name}` });
    res.json({ success: true, data: category });
  } catch (error) { next(error); }
});

router.get("/enrollments", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const filter = {};
    if (mongoose.isValidObjectId(req.query.courseId)) filter.courseId = req.query.courseId;
    if (mongoose.isValidObjectId(req.query.userId)) filter.userId = req.query.userId;
    if (["active", "completed", "cancelled", "refunded"].includes(String(req.query.status || ""))) filter.status = req.query.status;
    const [items, total] = await Promise.all([
      Enrollment.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("userId", "userName userEmail")
        .populate("courseId", "title status"),
      Enrollment.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

router.patch("/enrollments/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const enrollment = await Enrollment.findById(req.params.id);
    if (!enrollment) return errorResponse(res, 404, "NOT_FOUND", "Enrollment not found");
    const nextStatus = String(req.body.status || "");
    if (!["active", "completed", "cancelled", "refunded"].includes(nextStatus)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid enrollment status");
    }
    const before = enrollment.status;
    enrollment.status = nextStatus;
    if (nextStatus === "completed" && !enrollment.completedAt) enrollment.completedAt = new Date();
    await enrollment.save();
    await recordAuditEvent({
      actor: req.user,
      action: "enrollment.status_changed",
      targetType: "enrollment",
      targetId: enrollment._id,
      summary: `Enrollment status changed`,
      metadata: { from: before, to: nextStatus, userId: enrollment.userId, courseId: enrollment.courseId },
    });
    await createNotification({
      userId: enrollment.userId,
      title: "Enrollment updated",
      message: `Your enrollment status is now ${nextStatus}.`,
      type: nextStatus === "active" ? "success" : "warning",
      link: "/student-courses",
      sourceType: "enrollment",
      sourceId: enrollment._id,
    });
    res.json({ success: true, data: enrollment });
  } catch (error) { next(error); }
});

router.get("/reviews", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const filter = {};
    if (["visible", "reported", "hidden", "rejected"].includes(String(req.query.status || ""))) filter.status = req.query.status;
    const [items, total] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("studentId", "userName userEmail")
        .populate("courseId", "title"),
      Review.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

router.patch("/reviews/:id/moderation", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return errorResponse(res, 404, "NOT_FOUND", "Review not found");
    const status = String(req.body.status || "");
    if (!["visible", "hidden", "rejected"].includes(status)) return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid moderation status");
    const note = String(req.body.note || "").trim();
    if (note.length > 500) return errorResponse(res, 400, "VALIDATION_ERROR", "Note is too long");
    const before = review.status;
    review.status = status;
    review.moderationNote = note;
    review.moderatedBy = req.user._id;
    review.moderatedAt = new Date();
    await review.save();
    await recordAuditEvent({
      actor: req.user,
      action: "review.moderated",
      targetType: "review",
      targetId: review._id,
      summary: `Review moderated to ${status}`,
      reason: note,
      metadata: { from: before, to: status, courseId: review.courseId, studentId: review.studentId },
    });
    res.json({ success: true, data: review });
  } catch (error) { next(error); }
});

router.get("/discussions/reported", async (req, res, next) => {
  try {
    const [threads, messages] = await Promise.all([
      CourseDiscussionThread.find({ status: "reported" }).sort({ updatedAt: -1 }).limit(100).populate("authorId", "userName userEmail").populate("courseId", "title"),
      CourseDiscussionMessage.find({ status: "reported" }).sort({ updatedAt: -1 }).limit(100).populate("authorId", "userName userEmail").populate("courseId", "title"),
    ]);
    res.json({ success: true, data: { threads, messages } });
  } catch (error) { next(error); }
});

router.patch("/discussions/threads/:id/moderation", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const thread = await CourseDiscussionThread.findById(req.params.id);
    if (!thread) return errorResponse(res, 404, "NOT_FOUND", "Thread not found");
    const status = String(req.body.status || "");
    if (!["open", "closed", "hidden"].includes(status)) return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid status");
    thread.status = status;
    thread.moderatedBy = req.user._id;
    thread.moderatedAt = new Date();
    await thread.save();
    await recordAuditEvent({ actor: req.user, action: "discussion_thread.moderated", targetType: "discussion_thread", targetId: thread._id, summary: `Thread moderated to ${status}` });
    res.json({ success: true, data: thread });
  } catch (error) { next(error); }
});

router.patch("/discussions/messages/:id/moderation", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const message = await CourseDiscussionMessage.findById(req.params.id);
    if (!message) return errorResponse(res, 404, "NOT_FOUND", "Message not found");
    const status = String(req.body.status || "");
    if (!["visible", "hidden", "rejected"].includes(status)) return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid status");
    message.status = status;
    message.moderatedBy = req.user._id;
    message.moderatedAt = new Date();
    await message.save();
    await recordAuditEvent({ actor: req.user, action: "discussion_message.moderated", targetType: "discussion_message", targetId: message._id, summary: `Message moderated to ${status}` });
    res.json({ success: true, data: message });
  } catch (error) { next(error); }
});

router.get("/audit-events", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 30)));
    const filter = {};
    if (req.query.targetType) filter.targetType = String(req.query.targetType).trim();
    if (req.query.action) filter.action = String(req.query.action).trim();
    const [items, total] = await Promise.all([
      AuditEvent.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("actorId", "userName userEmail role"),
      AuditEvent.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, page, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

module.exports = router;
