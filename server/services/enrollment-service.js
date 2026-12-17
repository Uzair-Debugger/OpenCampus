const Enrollment = require("../models/Enrollment");
const Course = require("../models/Course");
const StudentCourses = require("../models/StudentCourses");

async function isEnrolled(userId, courseId) {
  return Boolean(await Enrollment.findOne({
    userId,
    courseId,
    status: { $in: ["active", "completed"] },
  }).select("_id"));
}

async function createEnrollment({ userId, courseId, source = "free", orderId }) {
  return Enrollment.findOneAndUpdate(
    { userId, courseId },
    {
      $setOnInsert: {
        userId,
        courseId,
        source,
        orderId,
        purchaseDate: new Date(),
        accessGrantedAt: new Date(),
        status: "active",
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function syncLegacyEnrollment({ userId, course, orderId, source }) {
  await createEnrollment({ userId, courseId: course._id, source, orderId });

  await StudentCourses.updateOne(
    { userId },
    {
      $setOnInsert: { userId },
      $addToSet: {
        courses: {
          courseId: String(course._id),
          title: course.title,
          instructorId: String(course.instructorId),
          instructorName: course.instructorName,
          dateOfPurchase: new Date(),
          courseImage: course.image,
        },
      },
    },
    { upsert: true }
  );

  await Course.updateOne(
    { _id: course._id },
    {
      $addToSet: {
        students: {
          studentId: String(userId),
          studentName: "",
          studentEmail: "",
          paidAmount: source === "paid" ? String(course.pricing || 0) : "0",
        },
      },
    }
  );
}

async function backfillEnrollments() {
  const Order = require("../models/Order");
  const legacyStudentCourses = await StudentCourses.find({});
  const confirmedOrders = await Order.find({ orderStatus: "confirmed" });
  let enrollmentCount = 0;

  for (const record of legacyStudentCourses) {
    for (const item of record.courses || []) {
      const course = await Course.findById(item.courseId).select("_id instructorId instructorName title image pricing");
      if (!course) continue;
      await createEnrollment({ userId: record.userId, courseId: course._id, source: "migration" });
      enrollmentCount += 1;
    }
  }

  for (const order of confirmedOrders) {
    const course = await Course.findById(order.courseId).select("_id instructorId instructorName title image pricing");
    if (!course) continue;
    await createEnrollment({
      userId: order.userId,
      courseId: course._id,
      source: "paid",
      orderId: order._id,
    });
    enrollmentCount += 1;
  }

  return { enrollmentRecordsProcessed: enrollmentCount };
}

module.exports = { isEnrolled, createEnrollment, syncLegacyEnrollment, backfillEnrollments };
