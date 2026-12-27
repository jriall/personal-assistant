-- CreateEnum
CREATE TYPE "BookStatus" AS ENUM ('want_to_read', 'reading', 'read');

-- CreateTable
CREATE TABLE "books" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "description" TEXT,
    "status" "BookStatus" NOT NULL DEFAULT 'want_to_read',
    "rating" SMALLINT,
    "start_date" DATE,
    "finish_date" DATE,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "book_areas" (
    "book_id" UUID NOT NULL,
    "area_id" UUID NOT NULL,

    CONSTRAINT "book_areas_pkey" PRIMARY KEY ("book_id","area_id")
);

-- CreateIndex
CREATE INDEX "books_user_id_created_at_idx" ON "books"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "book_areas_area_id_idx" ON "book_areas"("area_id");

-- AddForeignKey
ALTER TABLE "books" ADD CONSTRAINT "books_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_areas" ADD CONSTRAINT "book_areas_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_areas" ADD CONSTRAINT "book_areas_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API enforces these rules with helpful messages. The checks make sure that
-- no other code can break them. Prisma cannot express them in its schema.
ALTER TABLE "books"
    ADD CONSTRAINT "books_rating_from_1_to_5" CHECK ("rating" BETWEEN 1 AND 5),
    ADD CONSTRAINT "books_finish_date_only_when_read" CHECK ("status" = 'read' OR "finish_date" IS NULL),
    ADD CONSTRAINT "books_finish_date_not_before_start" CHECK ("finish_date" >= "start_date");
