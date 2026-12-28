-- CreateTable
CREATE TABLE "events" (
    "id" BIGSERIAL NOT NULL,
    "user_id" UUID NOT NULL,
    "request_id" UUID,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "time_zone" TEXT,
    "source" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "item_type" TEXT,
    "item_id" UUID,
    "data" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "events_user_id_occurred_at_idx" ON "events"("user_id", "occurred_at");

-- CreateIndex
CREATE INDEX "events_item_id_id_idx" ON "events"("item_id", "id");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Prisma cannot express this in its schema.
ALTER TABLE "events"
    ADD CONSTRAINT "events_whole_item" CHECK (num_nonnulls("item_type", "item_id") IN (0, 2));
