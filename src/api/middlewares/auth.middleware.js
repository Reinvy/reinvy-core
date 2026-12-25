const config = require("../../config/config");
const { AuthError, ValidationError } = require("../../utils/errors");
const { z } = require("zod");

const scope = z.object({
  user_id: z.string().regex(/^[\w-]{1,128}$/),
  room: z
    .string()
    .regex(/^[\w.-]{1,150}$/)
    .default("dm"),
  session: z
    .string()
    .regex(/^[\w-]{1,48}$/)
    .default("default"),
  source: z.enum(["api", "telegram", "discord"]),
});

module.exports = function authenticate(req, res, next) {
  const source = config.SERVICE_KEYS.get(req.get("X-Service-Key"));
  if (!source) return next(new AuthError());
  const data = req.params.user_id
    ? { ...req.query, user_id: req.params.user_id }
    : req.body;
  const parsed = scope.safeParse({ ...data, source: data.source ?? source });
  if (!parsed.success) return next(new ValidationError("Invalid scope"));
  if (source !== parsed.data.source) return next(new AuthError());
  const { user_id, room, session } = parsed.data;
  req.scope = {
    owner: user_id,
    room: source + ":" + room,
    name: session,
    source,
  };
  next();
};
