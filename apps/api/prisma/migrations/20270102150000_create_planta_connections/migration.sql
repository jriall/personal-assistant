-- CreateTable
CREATE TABLE "planta_connections" (
    "user_id" UUID NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "connected_at" TIMESTAMPTZ(3) NOT NULL,
    "rejected_at" TIMESTAMPTZ(3),
    "counted_on" DATE,
    "due_count" INTEGER NOT NULL DEFAULT 0,
    "overdue_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "planta_connections_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "planta_connections" ADD CONSTRAINT "planta_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
