const express = require("express");
const { v4: uuidv4 } = require("uuid");
const logger = require("./src/utils/logger");
const { AppError } = require("./src/utils/errors");

const healthRouter = require("./src/api/routes/health.route");

const app = express();

// ─── Body Parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false }));

// ─── Request Logger ─────────────────────────────────────────────────────────
app.use((req, res, next) => {
  req.requestId = uuidv4();
  const start = Date.now();
  res.on("finish", () => {
    logger.info("HTTP request", {
      request_id: req.requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      latency_ms: Date.now() - start,
    });
  });
  next();
});

// ─── Routes ─────────────────────────────────────────────────────────────────
app.use("/api/v1/health", healthRouter);

// Placeholder for future routes (mounted in bin/www after init)
app.mountRoutes = function () {
  const chatRouter = require("./src/api/routes/chat.route");
  const memoryRouter = require("./src/api/routes/memory.route");
  const configRouter = require("./src/api/routes/config.route");
  const usageRouter = require("./src/api/routes/usage.route");
  app.use("/api/v1/chat", chatRouter);
  app.use("/api/v1/memory", memoryRouter);
  app.use("/api/v1/config", configRouter);
  app.use("/api/v1/usage", usageRouter);
};

// ─── 404 Handler ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
});

// ─── Global Error Handler ───────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
  }

  // Unexpected/programming errors — do not leak details
  logger.error("Unexpected error", {
    request_id: req.requestId,
    error: err.message,
    stack: err.stack,
  });

  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" },
  });
});

module.exports = app;
