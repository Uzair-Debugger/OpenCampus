const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { errorResponse } = require("./http-middleware");

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return errorResponse(res, 401, "UNAUTHENTICATED", "Authentication required");
  }

  let payload;
  try {
    const token = authHeader.split(" ")[1];
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return errorResponse(res, 401, "UNAUTHENTICATED", "Invalid or expired token");
  }

  try {
    const user = await User.findById(payload._id).select("_id userName userEmail role isActive");
    if (!user) {
      return errorResponse(res, 401, "UNAUTHENTICATED", "Account no longer exists");
    }
    if (!user.isActive) {
      return errorResponse(res, 403, "ACCOUNT_DISABLED", "This account has been disabled");
    }
    req.user = {
      _id: user._id,
      userName: user.userName,
      userEmail: user.userEmail,
      role: user.role,
    };
    next();
  } catch (error) {
    next(error);
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || (roles.length && !roles.includes(req.user.role))) {
    return errorResponse(res, 403, "FORBIDDEN", "You do not have permission to perform this action");
  }
  next();
};

module.exports = authenticate;
module.exports.authenticate = authenticate;
module.exports.authorize = authorize;
