const mongoose = require("mongoose");
const { errorResponse } = require("./http-middleware");

function validateObjectIdParam(paramName) {
  return (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params[paramName])) {
      return errorResponse(res, 400, "INVALID_ID", `Invalid ${paramName}`);
    }
    next();
  };
}

function validateAuthBody(req, res, next) {
  const { userName, userEmail, password, role } = req.body || {};
  const details = [];
  if (req.path === "/register") {
    if (!userName?.trim()) details.push({ field: "userName", message: "User name is required" });
    if (!role || !["student", "instructor"].includes(role)) {
      details.push({ field: "role", message: "Role must be student or instructor" });
    }
  }
  if (!userEmail?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail.trim())) {
    details.push({ field: "userEmail", message: "A valid email is required" });
  }
  if (!password) {
    details.push({ field: "password", message: "Password is required" });
  } else if (req.path === "/register" && password.length < 8) {
    details.push({ field: "password", message: "Password must contain at least 8 characters" });
  }
  if (details.length) {
    return errorResponse(res, 400, "VALIDATION_ERROR", "One or more fields are invalid", details);
  }
  next();
}

module.exports = { validateObjectIdParam, validateAuthBody };
