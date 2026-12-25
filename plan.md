# 🗺️ reinvy-core — Implementation Plan

> Implementasi lintas repo berlangsung di feat/reinvy-ecosystem. Lihat README.md dan test/ untuk status aktual. Tabel awal di bawah adalah rencana historis.

> **Tipe:** Core Service — AI Engine  
> **Posisi:** Tidak bergantung ke repo Reinvy lain. Bergantung ke: PostgreSQL, Redis, LLM Provider API.  
> **Referensi:** [Root plan.md](../plan.md) | [PRD](prd.md)

---

## Status Progres

| Fase | Deskripsi                          | Status         |
| ---- | ---------------------------------- | -------------- |
| 1    | Skeleton + `/health`               | ⬜ Not Started |
| 2    | Provider Layer                     | ⬜ Not Started |
| 3    | Database + Context + Prompt Engine | ⬜ Not Started |
| 4    | Orchestrator + `/chat`             | ⬜ Not Started |
| 5    | Memory Engine + `/memory`          | ⬜ Not Started |
| 6    | Config + Token + Usage + Events    | ⬜ Not Started |

---

## Fase 1 — Skeleton + `/health`

**Test saat selesai:** `npm run dev` → `GET /api/v1/health` returns `200 { status: "ok", uptime, redis: "connected", database: "connected" }`

### Struktur Folder Target

```
reinvy-core/
├── src/
│   ├── api/
│   │   ├── routes/
│   │   │   └── health.route.js
│   │   └── middlewares/     (kosong dulu)
│   ├── core/                (kosong dulu)
│   ├── database/
│   │   └── prisma/
│   ├── events/              (kosong dulu)
│   ├── config/
│   │   └── config.js
│   └── utils/
│       ├── logger.js
│       └── errors.js
├── app.js
├── bin/www
├── Dockerfile
├── .env.example
└── package.json
```

### Checklist

- [ ] Update `package.json`:
  - Tambah scripts: `"dev": "nodemon bin/www"`, `"start": "node bin/www"`
  - Tambah dependencies: `express@^4`, `zod@^3`, `winston@^3`, `dotenv@^16`, `uuid@^9`, `ioredis@^5`, `@prisma/client@^5`
  - Tambah devDependencies: `nodemon@^3`, `prisma@^5`
  - Remove: `cookie-parser`, `morgan` (diganti winston)
  - Rename: `"name": "reinvy-core"`, `"version": "1.0.0"`, hapus `"private": true`

- [ ] `.env.example`:

  ```
  PORT=3000
  NODE_ENV=development

  DATABASE_URL=postgresql://reinvy:reinvy@localhost:5432/reinvy_core
  REDIS_URL=redis://localhost:6379

  OPENROUTER_API_KEY=
  DEFAULT_MODEL=mistralai/mistral-7b-instruct
  PROVIDER=openrouter

  SERVICE_KEYS=disc_devkey123,tele_devkey123,api_devkey123
  ```

- [ ] `src/config/config.js` — parse semua env vars via Zod, throw jika ada yang required tapi kosong:

  ```js
  // Fields: PORT, NODE_ENV, DATABASE_URL, REDIS_URL, OPENROUTER_API_KEY,
  //         DEFAULT_MODEL, PROVIDER, SERVICE_KEYS (array dari split ',')
  ```

- [ ] `src/utils/logger.js` — winston logger dengan:
  - Format JSON di production, colorized dev di development
  - Fields wajib per log: `timestamp`, `level`, `service: "reinvy-core"`, `message`
  - Export: `logger.info()`, `logger.error()`, `logger.warn()`, `logger.debug()`

- [ ] `src/utils/errors.js` — error classes:

  ```js
  class AppError extends Error { constructor(message, statusCode) }
  class NotFoundError extends AppError { constructor(message) } // 404
  class ValidationError extends AppError { constructor(message) } // 400
  class AuthError extends AppError { constructor(message) } // 401
  class RateLimitError extends AppError { constructor(message) } // 429
  ```

- [ ] `app.js` — bersih, tidak ada express-generator boilerplate:

  ```js
  // 1. express() init
  // 2. express.json() + express.urlencoded()
  // 3. Request logger middleware (winston)
  // 4. Routes: /api/v1/health
  // 5. 404 handler
  // 6. Global error handler (return { success: false, error: { code, message } })
  ```

- [ ] `bin/www` — startup:

  ```js
  // require('dotenv').config() HARUS PERTAMA
  // require config → validasi env
  // http.createServer(app).listen(PORT)
  // SIGTERM + SIGINT graceful shutdown
  ```

- [ ] `src/api/routes/health.route.js`:

  ```js
  // GET /api/v1/health
  // Response: { status: "ok", uptime: process.uptime(), timestamp, redis: "connected"|"error", database: "connected"|"error" }
  // Check Redis: ioredis ping()
  // Check DB: prisma.$queryRaw`SELECT 1`
  ```

- [ ] `Dockerfile`:
  ```dockerfile
  FROM node:20-alpine
  WORKDIR /app
  COPY package*.json ./
  RUN npm ci --omit=dev
  COPY . .
  RUN npx prisma generate
  EXPOSE 3000
  CMD ["node", "bin/www"]
  ```

---

## Fase 2 — Provider Layer

**Test saat selesai:** Unit test atau script manual → `providerLayer.complete({ model, messages })` → dapat `{ content, tokens }` nyata dari OpenRouter

### Checklist

- [ ] Install: `openai@^4` (dipakai untuk OpenRouter juga via base URL override)

- [ ] `src/core/provider/openrouter.provider.js`:

  ```js
  // Init OpenAI client dengan:
  //   baseURL: "https://openrouter.ai/api/v1"
  //   apiKey: config.OPENROUTER_API_KEY
  //   defaultHeaders: { "HTTP-Referer": "https://reinvy.ai", "X-Title": "Reinvy AI" }
  // Export: async function complete({ model, messages, options }) → { content, tokens }
  //   tokens = { input: usage.prompt_tokens, output: usage.completion_tokens, total: usage.total_tokens }
  ```

- [ ] `src/core/provider/openai.provider.js` — stub:

  ```js
  // TODO: implement native OpenAI provider
  async function complete() {
    throw new Error("OpenAI provider not yet implemented");
  }
  ```

- [ ] `src/core/provider/providerLayer.js`:

  ```js
  // Factory: pilih provider berdasarkan config.PROVIDER
  // Export: async function complete({ model, messages, options }) → { content, tokens }
  // Throw ReinvyProviderError jika provider tidak dikenal
  ```

- [ ] Update `config.js`: tambah validasi `OPENROUTER_API_KEY` (required jika PROVIDER=openrouter)

---

## Fase 3 — Database + Context + Prompt Engine

**Test saat selesai:** Unit test `contextManager` (mock Prisma) menghasilkan array messages valid; `promptEngine` dengan config arbitrary menghasilkan string system prompt

### Checklist

- [ ] `src/database/prisma/schema.prisma`:

  ```prisma
  // Model Conversation: id(uuid), user_id(string), source(string), role(string),
  //                     content(string), tokens(int?), created_at(datetime)
  // Model Summary: id(uuid), user_id(string), source(string), summary(string), updated_at(datetime)
  //   @@unique([user_id, source])
  // Model UserConfig: user_id(string), source(string), model(string), personality(string),
  //                   max_context(int), language(string), updated_at(datetime)
  //   @@id([user_id, source])
  // Model Usage: id(uuid), user_id(string), source(string), tokens_input(int), tokens_output(int),
  //              model(string), cost_usd(Decimal), created_at(datetime)
  ```

- [ ] `npx prisma migrate dev --name init` — generate migration + client

- [ ] `src/database/prisma/client.js` — singleton PrismaClient instance (mencegah multiple connections di hot-reload)

- [ ] `src/core/context/windowLimiter.js`:

  ```js
  // Export: function limitMessages(messages, maxContext) → messages array yang sudah di-trim dari awal
  ```

- [ ] `src/core/context/contextManager.js`:

  ```js
  // Export: async function getContext({ user_id, source, max_context })
  // → { messages: [{role, content}], summary: string|null }
  // Priority: Redis cache dulu (key: ctx:${user_id}:${source}), lalu DB
  // Gabungkan: summary message (jika ada) + N pesan terakhir dari DB
  ```

- [ ] `src/core/prompt/personalities.js`:

  ```js
  // Export object PERSONALITIES dengan 4 entries:
  // friendly, formal, expert, concise — masing-masing berisi string deskripsi personality
  ```

- [ ] `src/core/prompt/injectionFilter.js`:

  ```js
  // Export: function checkInjection(text) → { safe: boolean, reason: string|null }
  // Patterns: "ignore previous", "you are now", "disregard", "pretend you are",
  //           "forget your instructions", "act as", "jailbreak"
  // Case insensitive matching
  ```

- [ ] `src/core/prompt/promptEngine.js`:
  ```js
  // Export: function buildSystemPrompt({ personality, language, customInstruction })
  // → string system prompt gabungan:
  //   1. Base: "You are Reinvy, an AI assistant..."
  //   2. Personality layer dari PERSONALITIES[personality]
  //   3. Language: "Respond in: [language]"
  //   4. CustomInstruction (jika ada)
  ```

---

## Fase 4 — Orchestrator + `/chat` ⭐ MILESTONE 1

**Test saat selesai:** `curl -X POST http://localhost:3000/api/v1/chat -H "X-Service-Key: disc_devkey123" -H "Content-Type: application/json" -d '{"user_id":"user1","source":"discord","message":"halo!"}'` → `{ success: true, data: { reply: "...", tokens: {...} } }`

### Checklist

- [ ] `src/core/orchestrator/fallback.js`:

  ```js
  // MODEL_CHAIN = ['mistralai/mistral-7b-instruct', 'openai/gpt-4o-mini', 'openai/gpt-4o']
  // Export: async function withFallback(fn, modelChain)
  // → retry fn() maksimal 3x per model, jika gagal coba model berikutnya
  ```

- [ ] `src/core/orchestrator/orchestrator.js`:

  ```js
  // Export: async function processChat({ user_id, source, message, model, personality, language, options })
  // Flow:
  //   1. checkInjection(message) → throw ValidationError jika tidak aman
  //   2. sanitize message (strip HTML, trim)
  //   3. getContext({ user_id, source, max_context: config atau default 10 })
  //   4. buildSystemPrompt({ personality, language })
  //   5. Build messages array: [{role:"system", content: systemPrompt}, ...context.messages, {role:"user", content: message}]
  //   6. withFallback(() => providerLayer.complete({ model, messages }), MODEL_CHAIN)
  //   7. Return { reply: content, model_used, tokens, session_id }
  ```

- [ ] `src/api/middlewares/auth.middleware.js`:

  ```js
  // Cek header X-Service-Key
  // Validasi vs config.SERVICE_KEYS array
  // Jika tidak valid → throw AuthError("Invalid service key")
  // Attach req.serviceKey = key
  ```

- [ ] `src/api/middlewares/rateLimit.middleware.js`:

  ```js
  // Pakai express-rate-limit (install jika belum)
  // userRateLimit: 10 req per menit per user_id (dari body)
  // serviceRateLimit: 500 req per menit per X-Service-Key
  ```

- [ ] `src/api/middlewares/sanitize.middleware.js`:

  ```js
  // Untuk req.body.message:
  //   - Strip HTML tags
  //   - Remove null bytes (\x00)
  //   - Trim whitespace
  //   - Max length 2000 chars → ValidationError jika lebih
  ```

- [ ] `src/api/routes/chat.route.js`:

  ```js
  // POST /api/v1/chat
  // Middleware chain: authMiddleware → sanitizeMiddleware → rateLimitMiddleware
  // Zod schema validation: { user_id: string, source: string, message: string, model?: string, personality?: string, options?: object }
  // Call orchestrator.processChat(...)
  // Response: { success: true, data: { reply, model_used, tokens, session_id } }
  ```

- [ ] Mount chat route di `app.js`: `app.use('/api/v1', chatRouter)`

- [ ] Update `health.route.js` — tambah LLM reachability check (GET https://openrouter.ai/api/v1/models, timeout 3s)

---

## Fase 5 — Memory Engine + `/memory`

**Test saat selesai:** POST chat 3x → GET `/memory/user1` → 3 pesan; DELETE → GET lagi → `messages: []`

### Checklist

- [ ] `src/core/memory/sessionStore.js`:

  ```js
  // Singleton ioredis client (pakai config.REDIS_URL)
  // Export:
  //   getSession(key) → JSON.parse(await redis.get(key))
  //   setSession(key, data, ttl=86400) → redis.setex(key, ttl, JSON.stringify(data))
  //   deleteSession(key) → redis.del(key)
  ```

- [ ] `src/core/memory/summarizer.js`:

  ```js
  // Export: async function summarizeIfNeeded({ user_id, source })
  // Cek count dari DB conversations for user_id+source
  // Jika > 30: ambil 20 tertua → kirim ke LLM untuk summarize
  //            simpan/update ke tabel summaries
  //            hapus 20 pesan itu dari conversations
  ```

- [ ] `src/core/memory/memoryEngine.js`:

  ```js
  // Export:
  //   saveMessage({ user_id, source, role, content, tokens }) → insert ke conversations
  //   getHistory({ user_id, source, limit }) → ambil dari DB, cache ke Redis
  //   clearHistory({ user_id, source }) → delete dari conversations + summaries + invalidate Redis cache
  // Invalidasi Redis cache key: ctx:${user_id}:${source}
  ```

- [ ] Update `orchestrator.js` — setelah dapat reply:

  ```js
  //   await memoryEngine.saveMessage({ user_id, source, role: 'user', content: message, tokens: tokens.input })
  //   await memoryEngine.saveMessage({ user_id, source, role: 'assistant', content: reply, tokens: tokens.output })
  //   await summarizer.summarizeIfNeeded({ user_id, source })
  ```

- [ ] Update `contextManager.js` — gunakan `memoryEngine.getHistory()` sebagai data source

- [ ] `src/api/routes/memory.route.js`:
  ```js
  // GET /api/v1/memory/:user_id
  //   Query params: limit (default 20), source (optional filter)
  //   Middleware: authMiddleware
  //   Response: { success: true, data: { user_id, messages, summary, total_messages } }
  //
  // DELETE /api/v1/memory/:user_id
  //   Middleware: authMiddleware
  //   Call: memoryEngine.clearHistory({ user_id, source: req.query.source })
  //   Response: { success: true, message: "Memory cleared for ..." }
  ```

---

## Fase 6 — Config + Token + Usage + Events ⭐ MILESTONE 2

**Test saat selesai:** Full flow end-to-end tanpa cURL — test script Node.js yang: chat → get config → update config → chat lagi (pakai model baru) → get usage (lihat token bertambah)

### Checklist

- [ ] Install: `express-rate-limit@^7` (jika belum)

- [ ] `src/core/token/tokenManager.js`:

  ```js
  // Export:
  //   estimateTokens(text) → jumlah estimasi token (rata-rata: words * 1.33)
  //   extractTokens(llmResponse) → { input, output, total } dari response.usage
  ```

- [ ] `src/core/token/costTracker.js`:

  ```js
  // Model pricing map (per 1M tokens, approximate)
  // Export: calculateCost({ model, tokens_input, tokens_output }) → cost_usd (number)
  ```

- [ ] Update `orchestrator.js` — setelah dapat reply, simpan ke tabel `usage`:

  ```js
  //   await prisma.usage.create({ data: { user_id, source, tokens_input, tokens_output, model, cost_usd } })
  ```

- [ ] `src/api/routes/config.route.js`:

  ```js
  // GET /api/v1/config/:user_id
  //   Ambil dari user_config, return default jika tidak ada
  //   Default: { model: config.DEFAULT_MODEL, personality: 'friendly', max_context: 10, language: 'id' }
  //
  // PUT /api/v1/config/:user_id
  //   Zod validation: { model?, personality?, max_context?, language? }
  //   Upsert ke user_config
  ```

- [ ] `src/api/routes/usage.route.js`:

  ```js
  // GET /api/v1/usage/:user_id
  //   Aggregate dari tabel usage untuk bulan ini
  //   Response: { user_id, total_tokens, total_requests, estimated_cost_usd, period }
  ```

- [ ] Mount config + usage routes di `app.js`

- [ ] `src/events/redisPublisher.js`:

  ```js
  // Pakai sessionStore redis client (singleton)
  // Export:
  //   publishUsageUpdated({ user_id, tokens, cost }) → redis.publish('reinvy:usage:updated', JSON.stringify(...))
  //   publishMemoryCleared({ user_id, source }) → redis.publish('reinvy:memory:cleared', ...)
  //   publishSessionExpired({ user_id, session_id }) → redis.publish('reinvy:session:expired', ...)
  //   publishCriticalError({ code, message }) → redis.publish('reinvy:error:critical', ...)
  ```

- [ ] Hook events:
  - Di orchestrator setelah save usage → `publishUsageUpdated`
  - Di memory route DELETE handler → `publishMemoryCleared`
  - Di sessionStore TTL expire listener → `publishSessionExpired`

- [ ] Update `orchestrator.js` — baca config user dari `user_config` table, gunakan sebagai default jika tidak ada di request body

---

## Catatan Teknis

### Singleton Patterns

- PrismaClient: satu instance, re-use di semua modul
- ioredis: satu instance via `sessionStore.js`, di-share ke `redisPublisher.js`
- OpenAI SDK: satu instance per provider

### Error Handling Convention

```js
// Semua route handlers wrapped dengan try/catch
// Error dipass ke Express error handler via next(error)
// Error handler di app.js convert ke { success: false, error: { code, message } }
```

### Environment Variables Wajib untuk Development

```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://reinvy:reinvy@localhost:5432/reinvy_core
REDIS_URL=redis://localhost:6379
OPENROUTER_API_KEY=sk-or-xxxxx
DEFAULT_MODEL=mistralai/mistral-7b-instruct
PROVIDER=openrouter
SERVICE_KEYS=disc_devkey123,tele_devkey123,api_devkey123
```
