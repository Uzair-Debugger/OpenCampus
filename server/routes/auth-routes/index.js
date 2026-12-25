const express = require("express");
const {
  registerUser,
  loginUser,
} = require("../../controllers/auth-controller/index");
const authenticateMiddleware = require("../../middleware/auth-middleware");
const loginRateLimit = require("../../middleware/rate-limit");
const { validateAuthBody } = require("../../middleware/validation");
const { successResponse, errorResponse } = require("../../middleware/http-middleware");
const router = express.Router();

router.post("/register", validateAuthBody, registerUser);
router.post("/login", validateAuthBody, loginRateLimit, loginUser);
router.get("/check-auth", authenticateMiddleware, (req, res) => {
  const user = req.user;
  return successResponse(res, 200, { user }, "Authenticated user!");
});
router.post("/logout", authenticateMiddleware, (req, res) => {
  return successResponse(res, 200, null, "Logged out successfully");
});

const User = require("../../models/User");
router.patch("/profile", authenticateMiddleware, authenticateMiddleware.authorize("student"), async (req, res, next) => {
  const name = typeof req.body?.userName === "string" ? req.body.userName.trim() : "";
  if (!name || name.length > 80 || /[\x00-\x1F]/.test(name)) {
    return errorResponse(res, 400, "INVALID_NAME", "Enter a name between 1 and 80 characters.");
  }
  try {
    const id = req.user._id;
    if (await User.exists({ userName: name, _id: { $ne: id } })) {
      return errorResponse(res, 409, "CONFLICT", "That name is already in use.");
    }
    const result = await User.updateOne({ _id: id, isActive: true, role: "student" }, { $set: { userName: name } }, { runValidators: true });
    if (!result.matchedCount) return errorResponse(res, 403, "FORBIDDEN", "Account unavailable.");
    return successResponse(res, 200, { userName: name }, "Name saved.");
  } catch (error) {
    next(error);
  }
});

module.exports = router;
