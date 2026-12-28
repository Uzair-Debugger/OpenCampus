const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const LiveSession = require("../models/LiveSession");
const { isObjectIdOrHexString: valid } = require("mongoose");
const reject = (message, status = 403) => {
  throw Object.assign(new Error(message), { status, code: "CLASSROOM" });
};
async function courses(user) {
  const filter =
    user.role === "instructor"
      ? { instructorId: user._id }
      : user.role === "student"
        ? {
            _id: {
              $in: await Enrollment.distinct("courseId", {
                userId: user._id,
                status: { $in: ["active", "completed"] },
              }),
            },
          }
        : reject("Student or instructor account required.");
  return Course.find({ ...filter, status: "published" })
    .select("title instructorId")
    .lean();
}
async function access(user, id, hostOnly = false) {
  if (!valid(id)) reject("Invalid session.", 400);
  const session = await LiveSession.findById(id).lean();
  if (!session) reject("Session unavailable.", 404);
  const course = await Course.findById(session.courseId)
    .select("title instructorId status")
    .lean();
  if (!course) reject("Course unavailable.");
  const host =
    user.role === "instructor" &&
    String(course.instructorId) === String(user._id);
  if (
    !host &&
    (hostOnly ||
      user.role !== "student" ||
      course.status !== "published" ||
      !(await Enrollment.exists({
        courseId: course._id,
        userId: user._id,
        status: { $in: ["active", "completed"] },
      })))
  )
    reject("Course access required.");
  return { session, course, host };
}
module.exports = { access, courses, reject };
