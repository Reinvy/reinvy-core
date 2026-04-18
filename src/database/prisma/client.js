const { PrismaClient } = require("@prisma/client");

// Singleton pattern — prevents multiple connections during hot-reload in dev
let prisma;

function getPrisma() {
  if (!prisma) {
    prisma = new PrismaClient({
      log:
        process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  }
  return prisma;
}

module.exports = { getPrisma };
