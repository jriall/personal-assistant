-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('not_started', 'in_progress', 'done', 'not_doing');

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "due_date" DATE,
ADD COLUMN     "status" "ProjectStatus" NOT NULL DEFAULT 'not_started';
