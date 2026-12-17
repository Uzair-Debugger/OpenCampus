const paypal = require("../../helpers/paypal");
const Order = require("../../models/Order");
const Course = require("../../models/Course");
const StudentCourses = require("../../models/StudentCourses");
const Enrollment = require("../../models/Enrollment");
const { isPublicCourse } = require("../../services/course-visibility");

const createOrder = async (req, res) => {
  try {
    const { courseId } = req.body;
    const course = await Course.findById(courseId);
    if (!isPublicCourse(course)) {
      return res.status(404).json({ success: false, message: "Published course not found" });
    }
    const existing = await Enrollment.findOne({ userId: req.user._id, courseId });
    if (existing) return res.status(409).json({ success: false, code: "ALREADY_ENROLLED", message: "You are already enrolled in this course" });
    if (Number(course.pricing || 0) <= 0) {
      return res.status(400).json({ success: false, code: "FREE_COURSE", message: "Use the free enrollment endpoint for this course" });
    }

    const create_payment_json = {
      intent: "sale",
      payer: {
        payment_method: "paypal",
      },
      redirect_urls: {
        return_url: `${process.env.CLIENT_URL}/payment-return`,
        cancel_url: `${process.env.CLIENT_URL}/payment-cancel`,
      },
      transactions: [
        {
          item_list: {
            items: [
              {
                name: course.title,
                sku: courseId,
                price: course.pricing,
                currency: "USD",
                quantity: 1,
              },
            ],
          },
          amount: {
            currency: "USD",
            total: Number(course.pricing).toFixed(2),
          },
          description: course.title,
        },
      ],
    };

    paypal.payment.create(create_payment_json, async (error, paymentInfo) => {
      if (error) {
        console.log(error);
        return res.status(500).json({
          success: false,
          message: "Error while creating paypal payment!",
        });
      } else {
        const newlyCreatedCourseOrder = new Order({
          userId: req.user._id,
          userName: req.user.userName,
          userEmail: req.user.userEmail,
          orderStatus: "pending",
          paymentMethod: "paypal",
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
        });

        await newlyCreatedCourseOrder.save();

        const approveUrl = paymentInfo.links.find(
          (link) => link.rel == "approval_url"
        ).href;

        res.status(201).json({
          success: true,
          data: {
            approveUrl,
            orderId: newlyCreatedCourseOrder._id,
          },
        });
      }
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

const capturePaymentAndFinalizeOrder = async (req, res) => {
  try {
    const { paymentId, payerId, orderId } = req.body;

    let order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order can not be found",
      });
    }
    if (order.orderStatus === "confirmed") {
      const existingEnrollment = await Enrollment.findOne({ userId: order.userId, courseId: order.courseId });
      return res.status(200).json({
        success: true,
        message: "Order was already confirmed",
        data: { order, enrollment: existingEnrollment },
      });
    }
    if (String(order.userId) !== String(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to capture this order" });
    }

    if (paymentId) {
      const verified = await new Promise((resolve) => {
        paypal.payment.get(paymentId, (error, payment) => {
          if (error) return resolve(null);
          resolve(payment);
        });
      });
      if (!verified) {
        return res.status(400).json({ success: false, code: "PAYMENT_NOT_VERIFIED", message: "PayPal payment could not be verified" });
      }
      if (verified.state !== "approved" && verified.state !== "completed") {
        return res.status(400).json({ success: false, code: "PAYMENT_NOT_PAID", message: "PayPal payment is not approved" });
      }
    }

    order.paymentStatus = "paid";
    order.orderStatus = "confirmed";
    order.paymentId = paymentId;
    order.payerId = payerId;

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

    // Dual-write is retained only for migration compatibility.
    const studentCourses = await StudentCourses.findOne({
      userId: order.userId,
    });

    if (studentCourses) {
      studentCourses.courses.push({
        courseId: order.courseId,
        title: order.courseTitle,
        instructorId: order.instructorId,
        instructorName: order.instructorName,
        dateOfPurchase: order.orderDate,
        courseImage: order.courseImage,
      });

      await studentCourses.save();
    } else {
      const newStudentCourses = new StudentCourses({
        userId: order.userId,
        courses: [
          {
            courseId: order.courseId,
            title: order.courseTitle,
            instructorId: order.instructorId,
            instructorName: order.instructorName,
            dateOfPurchase: order.orderDate,
            courseImage: order.courseImage,
          },
        ],
      });

      await newStudentCourses.save();
    }

    //update the course schema students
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

    res.status(200).json({
      success: true,
      message: "Order confirmed",
      data: order,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

module.exports = { createOrder, capturePaymentAndFinalizeOrder };
