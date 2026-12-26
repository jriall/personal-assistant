-- CreateEnum
CREATE TYPE "TaskAction" AS ENUM ('inbox', 'next', 'waiting', 'scheduled', 'someday');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('not_started', 'in_progress', 'done', 'not_doing');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('high', 'medium', 'low');

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "action" "TaskAction" NOT NULL DEFAULT 'inbox',
ADD COLUMN     "area_id" UUID,
ADD COLUMN     "completed_at" TIMESTAMPTZ(3),
ADD COLUMN     "due_date" DATE,
ADD COLUMN     "priority" "TaskPriority",
ADD COLUMN     "project_id" UUID,
ADD COLUMN     "status" "TaskStatus" NOT NULL DEFAULT 'not_started';

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API enforces these rules with helpful messages. The checks make sure that
-- no other code can break them. Prisma cannot express them in its schema.
ALTER TABLE "tasks"
    ADD CONSTRAINT "tasks_scheduled_has_due_date" CHECK ("action" <> 'scheduled' OR "due_date" IS NOT NULL),
    ADD CONSTRAINT "tasks_area_only_without_project" CHECK ("project_id" IS NULL OR "area_id" IS NULL),
    ADD CONSTRAINT "tasks_completed_at_matches_status" CHECK (("status" IN ('done', 'not_doing')) = ("completed_at" IS NOT NULL));
