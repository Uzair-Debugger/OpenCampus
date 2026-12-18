const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema({
  userId: String,
  userName: String,
  userEmail: String,
  orderStatus: String,
  paymentMethod: String,
  paymentStatus: String,
  orderDate: Date,
  paymentId: String,
  payerId: String,
  instructorId: String,
  instructorName: String,
  courseImage: String,
  courseTitle: String,
  courseId: String,
  coursePricing: String,
  currency: { type: String, default: "USD" },
  stripeSessionId: { type: String, default: "" },
  stripePaymentIntentId: { type: String, default: "" },
});

module.exports = mongoose.model("Order", OrderSchema);
