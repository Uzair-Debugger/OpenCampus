const mongoose = require("mongoose");

const EnrollmentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  status: { type: String, enum: ["active", "completed", "cancelled"], default: "active" },
  source: { type: String, enum: ["free", "paid", "admin", "migration"], required: true },
  purchaseDate: { type: Date, default: Date.now },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
  accessGrantedAt: { type: Date, default: Date.now },
  completedAt: Date,
}, { timestamps: true });

EnrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model("Enrollment", EnrollmentSchema);
