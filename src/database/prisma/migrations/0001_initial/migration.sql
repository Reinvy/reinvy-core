-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tokens" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "summaries" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_config" (
    "user_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "model" TEXT NOT NULL DEFAULT 'mistralai/mistral-7b-instruct',
    "personality" TEXT NOT NULL DEFAULT 'friendly',
    "max_context" INTEGER NOT NULL DEFAULT 10,
    "language" TEXT NOT NULL DEFAULT 'id',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_config_pkey" PRIMARY KEY ("user_id","source")
);

-- CreateTable
CREATE TABLE "usage" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "tokens_input" INTEGER NOT NULL,
    "tokens_output" INTEGER NOT NULL,
    "model" TEXT NOT NULL,
    "cost_usd" DECIMAL(10,8) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversations_user_id_source_created_at_idx" ON "conversations"("user_id", "source", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "summaries_user_id_source_key" ON "summaries"("user_id", "source");

-- CreateIndex
CREATE INDEX "usage_user_id_source_created_at_idx" ON "usage"("user_id", "source", "created_at");
