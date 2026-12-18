const Assignment = require("../models/Assignment");
const Enrollment = require("../models/Enrollment");
const Notification = require("../models/Notification");
const Course = require("../models/Course");
const { createNotification } = require("./notification-service");

let running = false;

async function runDueSoonNotifications({ windowHours = 24 } = {}) {
  if (running) return { skipped: true, reason: "already_running" };
  running = true;
  try {
    const now = new Date();
    const soon = new Date(now.getTime() + windowHours * 60 * 60 * 1000);
    const assignments = await Assignment.find({ dueAt: { $gt: now, $lte: soon } }).select("_id courseId title dueAt").lean();
    let created = 0;
    for (const assignment of assignments) {
      const [course, enrollments] = await Promise.all([
        Course.findById(assignment.courseId).select("title"),
        Enrollment.find({ courseId: assignment.courseId, status: { $in: ["active", "completed"] } }).select("userId").lean(),
      ]);
      for (const enrollment of enrollments) {
        const exists = await Notification.exists({
          userId: enrollment.userId,
          sourceType: "assignment_due_soon",
          sourceId: assignment._id,
        });
        if (exists) continue;
        await createNotification({
          userId: enrollment.userId,
          title: "Assignment due soon",
          message: `"${assignment.title}" in ${course?.title || "your course"} is due soon.`,
          type: "warning",
          link: `/course/${assignment.courseId}/assessments`,
          sourceType: "assignment_due_soon",
          sourceId: assignment._id,
          metadata: { courseId: String(assignment.courseId), dueAt: assignment.dueAt },
          email: { subject: "Assignment due soon", text: `"${assignment.title}" is due soon.` },
        });
        created += 1;
      }
    }
    return { skipped: false, assignments: assignments.length, created };
  } finally {
    running = false;
  }
}

function startDeadlineNotifier() {
  const enabled = String(process.env.ENABLE_DEADLINE_NOTIFIER || "true").toLowerCase() !== "false";
  if (!enabled) return;
  // Best-effort in-process scheduler. Safe to run multiple times; deduped by notification existence.
  const intervalMs = Math.max(5 * 60 * 1000, Number(process.env.DEADLINE_NOTIFIER_INTERVAL_MS || 30 * 60 * 1000));
  setTimeout(() => {
    runDueSoonNotifications().catch((error) => {
      console.error(JSON.stringify({ level: "error", event: "due_soon_job_failed", message: error.message }));
    });
  }, 30 * 1000);
  setInterval(() => {
    runDueSoonNotifications().catch((error) => {
      console.error(JSON.stringify({ level: "error", event: "due_soon_job_failed", message: error.message }));
    });
  }, intervalMs);
}

module.exports = { runDueSoonNotifications, startDeadlineNotifier };
