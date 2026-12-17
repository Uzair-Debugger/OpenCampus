const jwt = require("jsonwebtoken");

function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return next();
  try {
    const payload = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
    req.user = payload;
  } catch {
    req.user = null;
  }
  next();
}

module.exports = optionalAuthenticate;
