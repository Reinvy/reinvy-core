const express = require("express");
const { v4: uuidv4 } = require("uuid");
const logger = require("./src/utils/logger");

const healthRouter = require("./src/api/routes/health.route");

const app = express();

// ─── Body Parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: false }));

// ─── Request Logger ─────────────────────────────────────────────────────────
app.use((req, res, next) => {
  req.requestId = uuidv4();
  const start = Date.now();
  res.on("finish", () => {
    logger.info("HTTP request", {
      request_id: req.requestId,
      method: req.method,
      path: req.originalUrl.split("?")[0].split("/").slice(0, 4).join("/"),
      status: res.statusCode,
      latency_ms: Date.now() - start,
    });
  });
  next();
});

// ─── Routes ─────────────────────────────────────────────────────────────────
app.use("/api/v1/health", healthRouter);

app.get("/live", (_, res) => res.json({ status: "ok" }));
for (const resource of [
  "chat",
  "memory",
  "config",
  "usage",
  "workspace",
  "deliveries",
]) {
  app.use(
    "/api/v1/" + resource,
    require("./src/api/routes/" + resource + ".route"),
  );
}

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
  if (err.type === "entity.parse.failed" || err.type === "entity.too.large")
    return res
      .status(err.status)
      .json({
        success: false,
        error: { code: "INVALID_BODY", message: "Invalid body" },
      });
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
