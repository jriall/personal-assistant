-- CreateTable
CREATE TABLE "oauth_records" (
    "key" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "session_id" UUID,
    "consumed_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "oauth_records_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "oauth_records_session_id_idx" ON "oauth_records"("session_id");

-- CreateIndex
CREATE INDEX "oauth_records_expires_at_idx" ON "oauth_records"("expires_at");

-- AddForeignKey
ALTER TABLE "oauth_records" ADD CONSTRAINT "oauth_records_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
