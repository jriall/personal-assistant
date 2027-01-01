-- CreateEnum
CREATE TYPE "BookCoverSearchStatus" AS ENUM ('found', 'not_found', 'failed', 'manual');

-- CreateTable
CREATE TABLE "book_cover_searches" (
    "book_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "BookCoverSearchStatus" NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMPTZ(3),
    "open_library_cover_id" INTEGER,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "book_cover_searches_pkey" PRIMARY KEY ("book_id")
);

-- CreateIndex
CREATE INDEX "book_cover_searches_user_id_idx" ON "book_cover_searches"("user_id");

-- AddForeignKey
ALTER TABLE "book_cover_searches" ADD CONSTRAINT "book_cover_searches_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_cover_searches" ADD CONSTRAINT "book_cover_searches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API makes sure of these. The checks make sure that no other code can break
-- them. Prisma cannot express them in its schema.
ALTER TABLE "book_cover_searches"
    ADD CONSTRAINT "book_cover_searches_only_failed_has_next_attempt" CHECK (("status" = 'failed') = ("next_attempt_at" IS NOT NULL)),
    ADD CONSTRAINT "book_cover_searches_only_cover_has_open_library_id" CHECK ("open_library_cover_id" IS NULL OR "status" IN ('found', 'manual'));
