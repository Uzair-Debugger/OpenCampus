const Order = require("../../models/Order");
const Course = require("../../models/Course");
const StudentCourses = require("../../models/StudentCourses");
const Enrollment = require("../../models/Enrollment");
const { isPublicCourse } = require("../../services/course-visibility");
const { getStripeClient } = require("../../helpers/stripe");

async function finalizePaidOrder(order, { paymentId, payerId, stripePaymentIntentId } = {}) {
  if (order.orderStatus === "confirmed") {
    const existingEnrollment = await Enrollment.findOne({ userId: order.userId, courseId: order.courseId });
    return { order, existingEnrollment, alreadyConfirmed: true };
  }

  order.paymentStatus = "paid";
  order.orderStatus = "confirmed";
  if (paymentId) order.paymentId = paymentId;
  if (payerId) order.payerId = payerId;
  if (stripePaymentIntentId) order.stripePaymentIntentId = stripePaymentIntentId;
  await order.save();

  await Enrollment.findOneAndUpdate(
    { userId: order.userId, courseId: order.courseId },
    {
      $setOnInsert: {
        userId: order.userId,
        courseId: order.courseId,
        status: "active",
        source: "paid",
        purchaseDate: order.orderDate,
        accessGrantedAt: new Date(),
        orderId: order._id,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Dual-write retained only for migration compatibility.
  const studentCourses = await StudentCourses.findOne({ userId: order.userId });
  const courseRecord = {
    courseId: order.courseId,
    title: order.courseTitle,
    instructorId: order.instructorId,
    instructorName: order.instructorName,
    dateOfPurchase: order.orderDate,
    courseImage: order.courseImage,
  };
  if (studentCourses) {
    const exists = (studentCourses.courses || []).some((c) => String(c.courseId) === String(order.courseId));
    if (!exists) {
      studentCourses.courses.push(courseRecord);
      await studentCourses.save();
    }
  } else {
    await new StudentCourses({ userId: order.userId, courses: [courseRecord] }).save();
  }

  await Course.findByIdAndUpdate(order.courseId, {
    $addToSet: {
      students: {
        studentId: order.userId,
        studentName: order.userName,
        studentEmail: order.userEmail,
        paidAmount: order.coursePricing,
      },
    },
  });

  return { order, alreadyConfirmed: false };
}

const createOrder = async (req, res) => {
  try {
    const { courseId } = req.body;
    const course = await Course.findById(courseId);
    if (!isPublicCourse(course)) {
      return res.status(404).json({ success: false, message: "Published course not found" });
    }
    const existing = await Enrollment.findOne({ userId: req.user._id, courseId });
    if (existing) return res.status(409).json({ success: false, code: "ALREADY_ENROLLED", message: "You are already enrolled in this course" });
    if (Number(course.pricing || 0) <= 0 || course.isFree === true) {
      return res.status(400).json({ success: false, code: "FREE_COURSE", message: "Use the free enrollment endpoint for this course" });
    }

    const stripe = getStripeClient();
    const amountInCents = Math.round(Number(course.pricing) * 100);
    if (!Number.isFinite(amountInCents) || amountInCents <= 0) {
      return res.status(400).json({ success: false, code: "INVALID_PRICE", message: "Course price is invalid" });
    }

    const newlyCreatedCourseOrder = new Order({
      userId: req.user._id,
      userName: req.user.userName,
      userEmail: req.user.userEmail,
      orderStatus: "pending",
      paymentMethod: "stripe",
      paymentStatus: "initiated",
      orderDate: new Date(),
      paymentId: "",
      payerId: "",
      instructorId: course.instructorId,
      instructorName: course.instructorName,
      courseImage: course.image,
      courseTitle: course.title,
      courseId,
      coursePricing: course.pricing,
      currency: "USD",
    });
    await newlyCreatedCourseOrder.save();

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: String(newlyCreatedCourseOrder._id),
      customer_email: req.user.userEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: amountInCents,
            product_data: {
              name: course.title || "Course",
              description: (course.subtitle || course.description || "").slice(0, 500) || undefined,
            },
          },
        },
      ],
      metadata: {
        orderId: String(newlyCreatedCourseOrder._id),
        courseId: String(course._id),
        userId: String(req.user._id),
      },
      success_url: `${process.env.CLIENT_URL}/payment-return?session_id={CHECKOUT_SESSION_ID}&order_id=${newlyCreatedCourseOrder._id}`,
      cancel_url: `${process.env.CLIENT_URL}/course/details/${course._id}?payment=cancelled`,
    });

    newlyCreatedCourseOrder.stripeSessionId = session.id;
    newlyCreatedCourseOrder.paymentId = session.id;
    await newlyCreatedCourseOrder.save();

    return res.status(201).json({
      success: true,
      data: {
        approveUrl: session.url,
        checkoutUrl: session.url,
        sessionId: session.id,
        orderId: newlyCreatedCourseOrder._id,
      },
    });
  } catch (err) {
    console.error(JSON.stringify({ level: "error", event: "stripe_create_order_failed", message: err.message }));
    return res.status(err.status || 500).json({
      success: false,
      code: err.code || "PAYMENT_CREATE_FAILED",
      message: err.status === 500 && err.code === "STRIPE_NOT_CONFIGURED" ? err.message : "Error while creating payment session",
    });
  }
};

const capturePaymentAndFinalizeOrder = async (req, res) => {
  try {
    const { paymentId, orderId, sessionId } = req.body;
    const stripeSessionId = sessionId || paymentId;

    let order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order can not be found" });
    }
    if (String(order.userId) !== String(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to capture this order" });
    }
    if (order.orderStatus === "confirmed") {
      const existingEnrollment = await Enrollment.findOne({ userId: order.userId, courseId: order.courseId });
      return res.status(200).json({ success: true, message: "Order was already confirmed", data: { order, enrollment: existingEnrollment } });
    }

    if (!stripeSessionId) {
      return res.status(400).json({ success: false, code: "MISSING_SESSION", message: "Stripe session id is required" });
    }
    if (order.stripeSessionId && order.stripeSessionId !== stripeSessionId) {
      return res.status(400).json({ success: false, code: "SESSION_MISMATCH", message: "Payment session does not match order" });
    }

    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(stripeSessionId);
    if (!session) {
      return res.status(400).json({ success: false, code: "PAYMENT_NOT_VERIFIED", message: "Stripe session could not be verified" });
    }
    if (session.payment_status !== "paid") {
      return res.status(400).json({ success: false, code: "PAYMENT_NOT_PAID", message: "Stripe payment is not completed" });
    }
    if (String(session.metadata?.orderId || "") !== String(order._id)) {
      return res.status(400).json({ success: false, code: "ORDER_MISMATCH", message: "Stripe session metadata does not match order" });
    }
    const expectedAmount = Math.round(Number(order.coursePricing) * 100);
    if (typeof session.amount_total === "number" && session.amount_total !== expectedAmount) {
      return res.status(400).json({ success: false, code: "AMOUNT_MISMATCH", message: "Payment amount does not match course price" });
    }

    order.stripeSessionId = session.id;
    order.paymentId = session.id;
    const result = await finalizePaidOrder(order, {
      paymentId: session.id,
      payerId: session.customer || "",
      stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyConfirmed ? "Order was already confirmed" : "Order confirmed",
      data: result.order,
    });
  } catch (err) {
    console.error(JSON.stringify({ level: "error", event: "stripe_capture_failed", message: err.message }));
    return res.status(err.status || 500).json({ success: false, code: err.code || "PAYMENT_CAPTURE_FAILED", message: "Some error occured!" });
  }
};

module.exports = { createOrder, capturePaymentAndFinalizeOrder, finalizePaidOrder };
