-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "push_address" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "sessions_push_address_key" ON "sessions"("push_address");
