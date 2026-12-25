-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "ordinal" SERIAL NOT NULL;

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Receipt" (
    "session" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "result" JSONB,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("session","key")
);

-- CreateTable
CREATE TABLE "Item" (
    "id" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "due" TIMESTAMP(3),
    "state" TEXT NOT NULL DEFAULT 'active',
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Outbox" (
    "id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_owner_room_name_key" ON "Session"("owner", "room", "name");

-- CreateIndex
CREATE INDEX "Receipt_created_idx" ON "Receipt"("created");

-- CreateIndex
CREATE INDEX "Item_owner_room_kind_idx" ON "Item"("owner", "room", "kind");

-- CreateIndex
CREATE INDEX "Item_kind_state_due_idx" ON "Item"("kind", "state", "due");
