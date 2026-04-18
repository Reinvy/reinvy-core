const express = require("express");
const router = express.Router();

// These will be initialized lazily to avoid circular deps
let prismaClient = null;
let redisClient = null;

function setPrisma(client) {
  prismaClient = client;
}
function setRedis(client) {
  redisClient = client;
}

router.get("/", async (req, res) => {
  const startTime = Date.now();
  const checks = { redis: "disconnected", database: "disconnected" };

  // Check Redis
  try {
    if (redisClient) {
      await redisClient.ping();
      checks.redis = "connected";
    }
  } catch {
    checks.redis = "error";
  }

  // Check Database
  try {
    if (prismaClient) {
      await prismaClient.$queryRaw`SELECT 1`;
      checks.database = "connected";
    }
  } catch {
    checks.database = "error";
  }

  const allHealthy =
    checks.redis === "connected" && checks.database === "connected";

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? "ok" : "degraded",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    latency_ms: Date.now() - startTime,
    ...checks,
  });
});

module.exports = router;
module.exports.setPrisma = setPrisma;
module.exports.setRedis = setRedis;
