const express = require("express");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const User = require("../models/User");
const Course = require("../models/Course");
const Order = require("../models/Order");
const router = express.Router();
const { validateObjectIdParam } = require("../middleware/validation");
const { errorResponse } = require("../middleware/http-middleware");

router.use(authenticate, authorize("admin"));

router.get("/dashboard", async (req, res, next) => {
  try {
    const [users, courses, orders] = await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Course.countDocuments(),
      Order.find({ orderStatus: "confirmed" }).select("coursePricing")
    ]);
    const revenue = orders.reduce((sum, order) => sum + Number(order.coursePricing || 0), 0);
    res.json({
      success: true,
      data: {
        roleCounts: users,
        courseCount: courses,
        orderCount: orders.length,
        revenue
      }
    });
  } catch (error) { next(error); }
});

router.get("/users", async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search = "" } = req.query;
    const filter = search ? { $or: [
      { userName: { $regex: search, $options: "i" } },
      { userEmail: { $regex: search, $options: "i" } }
    ] } : {};
    const [items, total] = await Promise.all([
      User.find(filter).select("-password").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
      User.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, page: Number(page), total, pages: Math.ceil(total / Number(limit)) } });
  } catch (error) { next(error); }
});

router.patch("/users/:id", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const allowed = {};
    if (["student", "instructor", "admin"].includes(req.body.role)) allowed.role = req.body.role;
    if (typeof req.body.isActive === "boolean") allowed.isActive = req.body.isActive;
    if (!Object.keys(allowed).length) return res.status(400).json({ success: false, message: "No valid user fields supplied" });
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if (target.role === "admin" && allowed.role !== undefined && allowed.role !== "admin") {
      const adminCount = await User.countDocuments({ role: "admin", isActive: true });
      if (adminCount <= 1) return errorResponse(res, 409, "LAST_ADMIN", "Cannot change the role of the last active admin");
    }
    if (target.role === "admin" && allowed.isActive === false) {
      const adminCount = await User.countDocuments({ role: "admin", isActive: true });
      if (adminCount <= 1) return errorResponse(res, 409, "LAST_ADMIN", "Cannot disable the last active admin");
    }
    const user = await User.findByIdAndUpdate(req.params.id, allowed, { new: true, runValidators: true }).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, data: user });
  } catch (error) { next(error); }
});

router.patch("/courses/:id/publish", validateObjectIdParam("id"), async (req, res, next) => {
  try {
    const update = req.body.published
      ? { isPublised: true, status: "published", publishedAt: new Date() }
      : { isPublised: false, status: "draft" };
    const course = await Course.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!course) return res.status(404).json({ success: false, message: "Course not found" });
    res.json({ success: true, data: course });
  } catch (error) { next(error); }
});

module.exports = router;
