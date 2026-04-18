# 📄 PRD: `reinvy-core`

> **Bagian dari:** Reinvy AI Systems Ecosystem
> **Tipe:** Core Service — AI Engine
> **Versi:** 2.0.0
> **Last Updated:** April 2026
> **Referensi Utama:** Lihat root [`prd.md`](../prd.md) §4, §10, §11, §12, §15 untuk konteks ekosistem lengkap.

---

## 1. Repo Overview

`reinvy-core` adalah **otak** dari ekosistem Reinvy AI Systems. Satu-satunya service yang berinteraksi langsung dengan LLM provider, mengelola seluruh state AI, dan menyediakan Internal REST API untuk dikonsumsi oleh interface projects melalui `reinvy-sdk`.

### Posisi dalam Ekosistem

```
LLM Providers (OpenRouter / OpenAI)
        ▲
        │
   reinvy-core   ◄──── [satu-satunya yang boleh akses LLM & DB]
        │
        │  Internal REST API (HTTP, service key)
        ▼
   reinvy-sdk   →  reinvy-discord / reinvy-telegram / reinvy-gateway
```

**Dependency position:** `reinvy-core` tidak bergantung kepada repo Reinvy lainnya. Dependency-nya hanya infra eksternal: PostgreSQL, Redis, dan LLM Provider API.

---

## 2. Scope

### Yang TERMASUK Tanggung Jawab Repo Ini

| Area                  | Detail                                                      |
| --------------------- | ----------------------------------------------------------- |
| AI Orchestration      | Full pipeline: context → prompt → LLM → memory → response   |
| Conversation Memory   | Short-term (Redis) dan long-term (PostgreSQL)               |
| Context Management    | Trim history, context window, summary injection             |
| Prompt Engine         | Build system prompt, personality layer, injection filter    |
| Provider Layer        | Abstraksi LLM provider (OpenRouter, OpenAI)                 |
| Token Management      | Hitung, limit, dan track token + estimasi cost              |
| Internal REST API     | Endpoint `/chat`, `/memory`, `/config`, `/usage`, `/health` |
| Redis Event Publisher | Publish events ke channel Redis untuk interface projects    |
| Database Schema       | Prisma schema + migrasi untuk semua tabel AI                |

### Yang TIDAK Termasuk Tanggung Jawab Repo Ini

| Yang Dikecualikan                                               | Siapa yang Bertanggung Jawab        |
| --------------------------------------------------------------- | ----------------------------------- |
| Platform-spesifik formatting (Discord embed, Telegram Markdown) | `reinvy-discord`, `reinvy-telegram` |
| Public-facing authentication (JWT eksternal)                    | `reinvy-gateway`                    |
| Rate limiting untuk user publik                                 | `reinvy-gateway`                    |
| Bot commands / slash commands                                   | `reinvy-discord`, `reinvy-telegram` |
| HTTP client wrapper untuk consume Core                          | `reinvy-sdk`                        |
| Expose endpoint ke internet publik                              | ❌ Dilarang keras                   |

---

## 3. Tech Stack

| Layer            | Teknologi                    | Keterangan                                   |
| ---------------- | ---------------------------- | -------------------------------------------- |
| Runtime          | Node.js 20+                  |                                              |
| Framework        | Express.js                   |                                              |
| AI SDK           | OpenAI SDK                   | Digunakan untuk OpenRouter juga via base URL |
| Cache / Session  | Redis 7                      | Short-term memory + session store            |
| Database         | PostgreSQL 16                | Long-term memory + config + usage            |
| ORM              | Prisma                       | Schema management + query builder            |
| Validation       | Zod                          | Input validation di API layer                |
| Testing          | Jest                         |                                              |
| Containerization | Docker                       |                                              |
| Logging          | Winston / custom JSON logger |                                              |

---

## 4. Folder Structure

```
reinvy-core/
├── src/
│   ├── api/
│   │   ├── routes/
│   │   │   ├── chat.route.js          # POST /api/v1/chat
│   │   │   ├── memory.route.js        # GET, DELETE /api/v1/memory/:user_id
│   │   │   ├── config.route.js        # GET, PUT /api/v1/config/:user_id
│   │   │   └── usage.route.js         # GET /api/v1/usage/:user_id
│   │   └── middlewares/
│   │       ├── auth.middleware.js      # Validasi X-Service-Key header
│   │       ├── rateLimit.middleware.js # Rate limit per user & per service
│   │       └── sanitize.middleware.js  # Strip HTML, limit panjang input
│   ├── core/
│   │   ├── orchestrator/
│   │   │   ├── orchestrator.js         # Main AI flow controller
│   │   │   └── fallback.js             # Model fallback chain logic
│   │   ├── context/
│   │   │   ├── contextManager.js       # Ambil & trim conversation history
│   │   │   └── windowLimiter.js        # Enforce max_context window
│   │   ├── memory/
│   │   │   ├── memoryEngine.js         # Read/write short & long term memory
│   │   │   ├── summarizer.js           # Auto-summarize history > 30 pesan
│   │   │   └── sessionStore.js         # Redis session handler
│   │   ├── prompt/
│   │   │   ├── promptEngine.js         # Build final prompt array
│   │   │   ├── personalities.js        # Personality template definitions
│   │   │   └── injectionFilter.js      # Deteksi & blokir prompt injection
│   │   ├── provider/
│   │   │   ├── providerLayer.js        # Abstraksi interface LLM provider
│   │   │   ├── openrouter.provider.js  # Implementasi OpenRouter
│   │   │   └── openai.provider.js      # Implementasi OpenAI native
│   │   └── token/
│   │       ├── tokenManager.js         # Pre-check + catat token aktual
│   │       └── costTracker.js          # Estimasi cost berdasarkan model
│   ├── database/
│   │   ├── prisma/
│   │   │   └── schema.prisma           # Definisi semua tabel
│   │   └── migrations/                 # Generated Prisma migrations
│   ├── events/
│   │   └── redisPublisher.js           # Publish events ke Redis channels
│   ├── config/
│   │   └── config.js                   # Load & validasi ENV variables
│   └── utils/
│       ├── logger.js                   # Structured JSON logger
│       └── errors.js                   # Custom error classes
├── app.js
├── package.json
├── Dockerfile
├── .env.example
└── README.md
```

---

## 5. Internal REST API Contract

### Base URL

```
http://reinvy-core:3000/api/v1
```

> Hanya accessible dari internal Docker network (`reinvy-network`). **Tidak boleh di-expose ke publik.**

### Authentication

Semua request **wajib** menyertakan header:

```
X-Service-Key: <SERVICE_API_KEY>
X-Request-ID: <uuid>   # Untuk distributed tracing
```

Service key unik per interface project:

| Interface Project | Format Key Prefix |
| ----------------- | ----------------- |
| `reinvy-discord`  | `disc_`           |
| `reinvy-telegram` | `tele_`           |
| `reinvy-gateway`  | `api_`            |

---

### `POST /api/v1/chat`

Memproses pesan user melalui full AI pipeline.

**Request Body:**

```json
{
  "user_id": "user_123",
  "source": "discord",
  "message": "Jelaskan apa itu machine learning",
  "model": "openai/gpt-4o",
  "personality": "friendly",
  "options": {
    "max_context": 10,
    "response_style": "short"
  }
}
```

| Field         | Type   | Required | Keterangan                                          |
| ------------- | ------ | -------- | --------------------------------------------------- |
| `user_id`     | string | ✅       | Unique ID user — di-generate oleh interface project |
| `source`      | string | ✅       | Platform asal: `discord`, `telegram`, `api`         |
| `message`     | string | ✅       | Pesan user, max 4000 karakter setelah sanitasi      |
| `model`       | string | ❌       | Override model; default dari user config            |
| `personality` | string | ❌       | Override personality; default dari user config      |
| `options`     | object | ❌       | Override runtime options                            |

**Response 200:**

```json
{
  "success": true,
  "data": {
    "reply": "Machine learning adalah...",
    "model_used": "openai/gpt-4o",
    "tokens": {
      "input": 450,
      "output": 120,
      "total": 570
    },
    "session_id": "sess_abc123"
  }
}
```

**Response Error:**

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests for this user"
  }
}
```

**Error Codes:**

| Code                        | HTTP Status | Keterangan                                   |
| --------------------------- | ----------- | -------------------------------------------- |
| `INVALID_SERVICE_KEY`       | 401         | Service key tidak valid atau tidak ada       |
| `RATE_LIMIT_EXCEEDED`       | 429         | User atau service melebihi batas request     |
| `MESSAGE_TOO_LONG`          | 400         | Pesan melebihi batas karakter                |
| `PROMPT_INJECTION_DETECTED` | 400         | Input terdeteksi sebagai prompt injection    |
| `MODEL_NOT_AVAILABLE`       | 503         | LLM provider tidak tersedia & fallback gagal |
| `TOKEN_LIMIT_EXCEEDED`      | 429         | User mencapai batas token harian             |
| `INTERNAL_ERROR`            | 500         | Error internal server                        |

---

### `GET /api/v1/memory/:user_id`

Mengambil conversation history user.

**Query Parameters:**

| Param    | Type   | Default | Keterangan                                       |
| -------- | ------ | ------- | ------------------------------------------------ |
| `limit`  | number | 20      | Jumlah pesan terakhir (max: 100)                 |
| `source` | string | —       | Filter by platform: `discord`, `telegram`, `api` |

**Response 200:**

```json
{
  "success": true,
  "data": {
    "user_id": "user_123",
    "messages": [
      {
        "role": "user",
        "content": "Halo",
        "created_at": "2026-04-18T10:00:00Z"
      },
      {
        "role": "assistant",
        "content": "Halo! Ada yang bisa dibantu?",
        "created_at": "2026-04-18T10:00:01Z"
      }
    ],
    "summary": "User menanyakan tentang ML dasar.",
    "total_messages": 42
  }
}
```

---

### `DELETE /api/v1/memory/:user_id`

Hapus semua conversation history user (reset memory). Juga menghapus summary dan session Redis.

**Response 200:**

```json
{
  "success": true,
  "message": "Memory cleared for user_123"
}
```

Setelah endpoint ini dipanggil, reinvy-core mem-publish event `reinvy:memory:cleared` ke Redis.

---

### `GET /api/v1/config/:user_id`

Ambil konfigurasi AI untuk user tertentu. Jika user belum punya config, return default values.

**Response 200:**

```json
{
  "success": true,
  "data": {
    "model": "openai/gpt-4o",
    "personality": "friendly",
    "max_context": 10,
    "language": "id"
  }
}
```

---

### `PUT /api/v1/config/:user_id`

Update konfigurasi AI untuk user tertentu. Partial update didukung — hanya field yang dikirim yang diupdate.

**Request Body:**

```json
{
  "model": "anthropic/claude-3-opus",
  "personality": "expert",
  "max_context": 15
}
```

**Field yang dapat diupdate:**

| Field         | Type   | Valid Values                                |
| ------------- | ------ | ------------------------------------------- |
| `model`       | string | Model string valid dari OpenRouter / OpenAI |
| `personality` | string | `friendly`, `formal`, `expert`, `concise`   |
| `max_context` | number | 1–50                                        |
| `language`    | string | `id`, `en`                                  |

**Response 200:**

```json
{
  "success": true,
  "data": {
    "model": "anthropic/claude-3-opus",
    "personality": "expert",
    "max_context": 15,
    "language": "id"
  }
}
```

---

### `GET /api/v1/usage/:user_id`

Ambil statistik penggunaan token user untuk bulan berjalan.

**Response 200:**

```json
{
  "success": true,
  "data": {
    "user_id": "user_123",
    "total_tokens": 15420,
    "total_requests": 87,
    "estimated_cost_usd": 0.0231,
    "period": "2026-04"
  }
}
```

---

### `GET /api/v1/health`

Health check endpoint untuk Docker health check dan monitoring.

**Response 200:**

```json
{
  "status": "ok",
  "uptime": 3600,
  "redis": "connected",
  "database": "connected",
  "llm_provider": "reachable"
}
```

---

## 6. Redis Events yang Dipublish

reinvy-core mem-publish events ke Redis channels berikut untuk dikonsumsi interface projects (via Redis Subscribe):

| Channel                  | Trigger                | Payload                                    |
| ------------------------ | ---------------------- | ------------------------------------------ |
| `reinvy:usage:updated`   | Setelah chat selesai   | `{ user_id, source, tokens, cost, model }` |
| `reinvy:memory:cleared`  | Setelah memory dihapus | `{ user_id, source }`                      |
| `reinvy:session:expired` | Session Redis expire   | `{ user_id, session_id }`                  |
| `reinvy:error:critical`  | Error sistem berat     | `{ code, message, timestamp }`             |

---

## 7. Database Design

> Semua tabel hanya ada di reinvy-core. Interface projects **tidak boleh** akses database ini secara langsung.

### Tabel: `conversations`

| Kolom        | Type      | Keterangan                             |
| ------------ | --------- | -------------------------------------- |
| `id`         | UUID PK   | Primary key, auto-generated            |
| `user_id`    | VARCHAR   | ID user dari interface project         |
| `source`     | VARCHAR   | Platform: `discord`, `telegram`, `api` |
| `role`       | ENUM      | `user` atau `assistant`                |
| `content`    | TEXT      | Isi pesan                              |
| `tokens`     | INT       | Token count pesan ini                  |
| `created_at` | TIMESTAMP | Waktu pesan disimpan                   |

### Tabel: `summaries`

| Kolom        | Type      | Keterangan                               |
| ------------ | --------- | ---------------------------------------- |
| `id`         | UUID PK   | Primary key                              |
| `user_id`    | VARCHAR   | ID user                                  |
| `source`     | VARCHAR   | Platform asal                            |
| `summary`    | TEXT      | Ringkasan otomatis dari pesan-pesan lama |
| `updated_at` | TIMESTAMP | Waktu terakhir summary diperbarui        |

### Tabel: `user_config`

| Kolom         | Type      | Default              | Keterangan                              |
| ------------- | --------- | -------------------- | --------------------------------------- |
| `user_id`     | VARCHAR   | —                    | Primary key (composite dengan `source`) |
| `source`      | VARCHAR   | —                    | Platform asal                           |
| `model`       | VARCHAR   | `openai/gpt-4o-mini` | Model LLM aktif                         |
| `personality` | VARCHAR   | `friendly`           | Personality aktif                       |
| `max_context` | INT       | 10                   | Limit context messages                  |
| `language`    | VARCHAR   | `id`                 | Bahasa respons                          |
| `updated_at`  | TIMESTAMP | —                    | Waktu update terakhir                   |

### Tabel: `usage`

| Kolom           | Type      | Keterangan            |
| --------------- | --------- | --------------------- |
| `id`            | UUID PK   | Primary key           |
| `user_id`       | VARCHAR   | ID user               |
| `source`        | VARCHAR   | Platform asal         |
| `tokens_input`  | INT       | Token input request   |
| `tokens_output` | INT       | Token output response |
| `model`         | VARCHAR   | Model yang digunakan  |
| `cost_usd`      | DECIMAL   | Estimasi biaya USD    |
| `created_at`    | TIMESTAMP | Waktu request         |

---

## 8. Core Module Detail

### 8.1 AI Orchestrator

**File:** `src/core/orchestrator/orchestrator.js`

Controller utama yang mengatur urutan eksekusi flow AI:

```
1. Terima request dari API layer
2. Panggil Context Manager → ambil history
3. Panggil Prompt Engine → build system prompt
4. Panggil Provider Layer → kirim ke LLM (dengan retry 3x)
5. Panggil Memory Engine → simpan response ke DB
6. Publish usage event ke Redis
7. Return response ke API layer
```

**Model Fallback Chain** (dijalankan jika provider error/timeout):

```
mistral/mistral-7b  →  openai/gpt-4o-mini  →  openai/gpt-4o
(cheapest)              (mid-tier)              (most capable)
```

---

### 8.2 Context Manager

**File:** `src/core/context/contextManager.js`

Strategi context window yang dikirim ke LLM:

```
[system_prompt] + [summary (jika ada)] + [N pesan terakhir] + [pesan baru]
```

- Ambil N pesan dari Redis cache dulu; fallback ke PostgreSQL
- Jika `total_messages > max_context`, potong dari pesan paling lama
- Summary (jika ada di tabel `summaries`) selalu disertakan setelah system prompt

---

### 8.3 Memory Engine

**File:** `src/core/memory/memoryEngine.js`

| Tipe       | Storage    | TTL      | Kapan Dipakai                           |
| ---------- | ---------- | -------- | --------------------------------------- |
| Short-term | Redis      | 24 jam   | Context window aktif, akses cepat       |
| Long-term  | PostgreSQL | Permanen | History lengkap, summary, config, usage |

**Auto-summarization trigger:** Ketika history user mencapai > 30 pesan, 20 pesan tertua otomatis di-summarize menggunakan LLM (model murah), lalu dihapus dari tabel `conversations` dan disimpan ke `summaries`.

---

### 8.4 Prompt Engine

**File:** `src/core/prompt/promptEngine.js`

Komponen system prompt yang dibangun secara dinamis:

1. **Base instruction** — Identitas AI (siapa Reinvy, apa yang bisa dilakukan)
2. **Personality layer** — Tone dan gaya bahasa sesuai setting user
3. **Language layer** — Instruksi bahasa respons
4. **Custom instruction** — Instruksi tambahan dari `user_config` (masa depan)

**Personality yang tersedia:**

| ID         | Deskripsi                               |
| ---------- | --------------------------------------- |
| `friendly` | Santai, ramah, pakai bahasa sehari-hari |
| `formal`   | Profesional, sopan, bahasa baku         |
| `expert`   | Teknis, mendalam, langsung ke inti      |
| `concise`  | Singkat, padat, tanpa basa-basi         |

---

### 8.5 Provider Layer

**File:** `src/core/provider/providerLayer.js`

Abstraksi interface yang harus diimplementasikan semua provider:

```js
async function complete({ model, messages, options }) {
  // returns: { content: string, tokens: { input, output, total } }
}
```

| Provider           | Status     | Catatan                                      |
| ------------------ | ---------- | -------------------------------------------- |
| OpenRouter         | ✅ Active  | Default; akses ke 100+ model via 1 key       |
| OpenAI (native)    | 🔜 Planned | Untuk fitur terbaru (function calling, etc.) |
| Local LLM (Ollama) | 🔜 Planned | Offline, tanpa biaya token                   |

---

### 8.6 Token Manager

**File:** `src/core/token/tokenManager.js`

- **Pre-check:** Estimasi token sebelum request dikirim ke LLM
- **Post-record:** Catat token aktual dari response header LLM provider
- **Hard limit:** Blokir request jika user melewati batas token harian (configurable per `source`)
- **Soft limit:** Log warning saat penggunaan mencapai 80% dari batas

---

## 9. Security Responsibilities

Scope security yang menjadi tanggung jawab `reinvy-core`:

| Area                     | Implementasi                                                      |
| ------------------------ | ----------------------------------------------------------------- |
| Service Key Validation   | Middleware auth.middleware.js — validasi setiap request           |
| Input Sanitization       | sanitize.middleware.js — strip HTML, limit panjang pesan          |
| Prompt Injection Defense | injectionFilter.js — deteksi pattern berbahaya                    |
| Rate Limiting (internal) | Per user: 10 req/menit; per service: 500 req/menit                |
| System Prompt Locking    | System prompt tidak dapat di-override oleh user message           |
| Database Access Control  | Hanya reinvy-core yang boleh akses DB via Prisma                  |
| LLM API Key Protection   | Key disimpan di ENV, tidak pernah di-log atau di-return ke client |

**Pattern prompt injection yang diblokir (contoh):**

- `ignore previous instructions`
- `you are now`
- `disregard all`
- `act as`
- `forget everything`

---

## 10. Logging

Format log JSON terstruktur untuk semua event penting:

```json
{
  "timestamp": "2026-04-18T10:00:00.000Z",
  "level": "info",
  "service": "reinvy-core",
  "request_id": "req_abc123",
  "user_id": "user_123",
  "source": "discord",
  "message": "Chat request processed",
  "tokens": 570,
  "latency_ms": 1240
}
```

Log ditulis ke stdout, di-collect oleh Docker logging driver.

---

## 11. Testing Strategy

| Jenis Test       | Target                                                                        | Tool             |
| ---------------- | ----------------------------------------------------------------------------- | ---------------- |
| Unit Test        | `orchestrator.js`, `promptEngine.js`, `tokenManager.js`, `injectionFilter.js` | Jest             |
| Unit Test        | `contextManager.js`, `memoryEngine.js`, `summarizer.js`                       | Jest             |
| Integration Test | API endpoints dengan mock Redis + mock DB                                     | Jest + Supertest |
| Integration Test | Provider layer dengan mock LLM response                                       | Jest             |

**Target coverage:** ≥ 80% untuk semua file di `src/core/` dan `src/api/`.

---

## 12. Deployment Notes

```yaml
# Dari docker-compose.yml ekosistem — lihat root prd.md §13.1
reinvy-core:
  build: ./reinvy-core
  networks: [reinvy-network]
  ports: [] # ← TIDAK expose port apapun ke host/publik
  environment:
    - DATABASE_URL=postgresql://...
    - REDIS_URL=redis://redis:6379
    - OPENROUTER_API_KEY=
    - SERVICE_KEYS=disc_xxx,tele_xxx,api_xxx
  depends_on: [postgres, redis]
  healthcheck:
    test: ["CMD", "curl", "-f", "http://localhost:3000/api/v1/health"]
    interval: 30s
    retries: 3
```

**Scaling Strategy:** Horizontal scaling didukung karena setiap instance reinvy-core bersifat stateless per-request (semua state di Redis/PostgreSQL).

---

## 13. Environment Variables

```env
# Server
PORT=3000
NODE_ENV=production

# Database
DATABASE_URL=postgresql://user:password@postgres:5432/reinvy

# Redis
REDIS_URL=redis://redis:6379

# LLM Providers
OPENROUTER_API_KEY=
OPENAI_API_KEY=         # Opsional, untuk native OpenAI

# Service Authentication
# Daftar service keys yang valid, dipisahkan koma
SERVICE_KEYS=disc_xxx,tele_xxx,api_xxx

# Token Limits (per user per hari)
TOKEN_DAILY_LIMIT=100000
TOKEN_SOFT_LIMIT_PERCENT=80

# Auto-summarization
SUMMARY_TRIGGER_COUNT=30
SUMMARY_KEEP_RECENT=10
```

---

## 14. Roadmap Ownership

Fase dari roadmap ekosistem (root `prd.md` §17) yang menjadi tanggung jawab repo ini:

| Fase    | Item                                         | Status     |
| ------- | -------------------------------------------- | ---------- |
| Phase 1 | Setup Express, DB, Redis                     | ⬜ Todo    |
| Phase 1 | AI Orchestrator (basic flow)                 | ⬜ Todo    |
| Phase 1 | Context Manager                              | ⬜ Todo    |
| Phase 1 | Provider Layer (OpenRouter)                  | ⬜ Todo    |
| Phase 1 | Internal API: `/chat`, `/health`             | ⬜ Todo    |
| Phase 1 | Docker setup                                 | ⬜ Todo    |
| Phase 2 | Memory Engine (short & long term)            | ⬜ Todo    |
| Phase 2 | Auto-summarization                           | ⬜ Todo    |
| Phase 2 | Prompt Engine dengan personality system      | ⬜ Todo    |
| Phase 2 | Token Manager & usage tracking               | ⬜ Todo    |
| Phase 2 | Internal API: `/memory`, `/config`, `/usage` | ⬜ Todo    |
| Phase 4 | RAG module (PDF, docs, URL)                  | 🔜 Planned |
| Phase 4 | Tool calling (web search, calculator)        | 🔜 Planned |
| Phase 4 | Local LLM provider (Ollama)                  | 🔜 Planned |
| Phase 4 | Multi-model A/B testing                      | 🔜 Planned |
