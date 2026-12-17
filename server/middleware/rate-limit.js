const attempts = new Map();

function loginRateLimit(req, res, next) {
  const key = `${req.ip}:${String(req.body?.userEmail || "").toLowerCase().trim()}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const limit = 10;
  const record = attempts.get(key);

  if (!record || record.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (record.count >= limit) {
    return res.status(429).json({
      success: false,
      code: "RATE_LIMITED",
      message: "Too many login attempts. Try again later.",
    });
  }
  record.count += 1;
  next();
}

module.exports = loginRateLimit;
