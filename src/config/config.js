const { z } = require("zod");

const envSchema = z.object({
  MONTHLY_TOKEN_LIMIT: z.coerce.number().int().nonnegative().default(0),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  OPENROUTER_API_KEY: z.string().optional(),
  DEFAULT_MODEL: z.string().default("mistralai/mistral-7b-instruct"),
  PROVIDER: z
    .enum(["openrouter", "openai", "ollama", "mock"])
    .default("openrouter"),
  SERVICE_KEYS: z.string().min(1, "SERVICE_KEYS is required"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

if (env.PROVIDER === "mock" && env.NODE_ENV === "production")
  throw Error("Mock provider disabled");
const keys = new Map();
for (const entry of env.SERVICE_KEYS.split(",")) {
  const [source, key, ...rest] = entry.trim().split(":");
  if (
    !["telegram", "discord", "api"].includes(source) ||
    !key ||
    rest.length ||
    keys.has(key) ||
    (env.NODE_ENV === "production" && key.length < 32)
  )
    throw Error("Use unique source:key service credentials");
  keys.set(key, source);
}
module.exports = {
  MONTHLY_TOKEN_LIMIT: env.MONTHLY_TOKEN_LIMIT,
  PORT: env.PORT,
  NODE_ENV: env.NODE_ENV,
  DATABASE_URL: env.DATABASE_URL,
  REDIS_URL: env.REDIS_URL,
  OPENROUTER_API_KEY: env.OPENROUTER_API_KEY,
  DEFAULT_MODEL: env.DEFAULT_MODEL,
  PROVIDER: env.PROVIDER,
  SERVICE_KEYS: keys,
  MODELS: new Set([
    env.DEFAULT_MODEL,
    ...(process.env.EXTRA_MODELS || "").split(",").filter(Boolean),
  ]),
  isDev: env.NODE_ENV === "development",
  isProd: env.NODE_ENV === "production",
};
