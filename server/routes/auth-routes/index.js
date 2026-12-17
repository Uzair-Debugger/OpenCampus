const express = require("express");
const {
  registerUser,
  loginUser,
} = require("../../controllers/auth-controller/index");
const authenticateMiddleware = require("../../middleware/auth-middleware");
const loginRateLimit = require("../../middleware/rate-limit");
const { validateAuthBody } = require("../../middleware/validation");
const { successResponse } = require("../../middleware/http-middleware");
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

module.exports = router;
