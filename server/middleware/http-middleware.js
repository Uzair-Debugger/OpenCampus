function successResponse(res, status, data, message, meta) {
  const body = { success: true, data };
  if (message) body.message = message;
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

function errorResponse(res, status, code, message, details) {
  const body = { success: false, code, message };
  if (details) body.details = details;
  return res.status(status).json(body);
}

function notFound(req, res) {
  return errorResponse(res, 404, "NOT_FOUND", "Route not found");
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err?.name === "MulterError") {
    const tooLarge = err.code === "LIMIT_FILE_SIZE";
    return errorResponse(
      res,
      tooLarge ? 413 : 400,
      tooLarge ? "FILE_TOO_LARGE" : "INVALID_UPLOAD",
      tooLarge ? "Uploaded file exceeds the allowed size" : "Upload request is invalid"
    );
  }
  if (err?.code === 11000) {
    return errorResponse(res, 409, "CONFLICT", "A record with this value already exists");
  }
  if (err?.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return errorResponse(res, 400, "VALIDATION_ERROR", "One or more fields are invalid", details);
  }
  if (err?.name === "CastError") {
    return errorResponse(res, 400, "INVALID_ID", "A provided resource ID is invalid");
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error(JSON.stringify({ level: "error", requestId: req.requestId, message: err.message }));
  }
  return errorResponse(
    res,
    status,
    err.code || "INTERNAL_ERROR",
    status >= 500 ? "Something went wrong" : err.message || "Request failed"
  );
}

function requestLogger(req, res, next) {
  req.requestId = req.headers["x-request-id"] || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  res.setHeader("X-Request-Id", req.requestId);
  const started = Date.now();
  res.on("finish", () => {
    console.info(JSON.stringify({
      level: "http",
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Date.now() - started,
    }));
  });
  next();
}

module.exports = { successResponse, errorResponse, notFound, errorHandler, requestLogger };
