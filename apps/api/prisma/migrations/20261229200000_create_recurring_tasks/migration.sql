-- CreateEnum
CREATE TYPE "RepeatFrom" AS ENUM ('schedule', 'completion');

-- CreateEnum
CREATE TYPE "RepeatUnit" AS ENUM ('day', 'week', 'month', 'year');

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "finished_on" DATE,
ADD COLUMN     "occurrence" INTEGER,
ADD COLUMN     "recurring_task_id" UUID,
ADD COLUMN     "scheduled_on" DATE,
ADD COLUMN     "withdrawn_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "recurring_tasks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" "TaskPriority",
    "project_id" UUID,
    "area_id" UUID,
    "repeat_from" "RepeatFrom" NOT NULL,
    "repeat_every" INTEGER NOT NULL,
    "repeat_unit" "RepeatUnit" NOT NULL,
    "starts_on" DATE NOT NULL,
    "paused_at" TIMESTAMPTZ(3),
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "recurring_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recurring_tasks_user_id_created_at_idx" ON "recurring_tasks"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "tasks_recurring_task_id_occurrence_key" ON "tasks"("recurring_task_id", "occurrence");

-- AddForeignKey
ALTER TABLE "recurring_tasks" ADD CONSTRAINT "recurring_tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_tasks" ADD CONSTRAINT "recurring_tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_tasks" ADD CONSTRAINT "recurring_tasks_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_recurring_task_id_fkey" FOREIGN KEY ("recurring_task_id") REFERENCES "recurring_tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API makes sure of these. The checks make sure that no other code can
-- break them. Prisma cannot express them, or the index, in its schema.
ALTER TABLE "recurring_tasks"
    ADD CONSTRAINT "recurring_tasks_repeat_every_in_range" CHECK ("repeat_every" BETWEEN 1 AND 365),
    ADD CONSTRAINT "recurring_tasks_area_only_without_project" CHECK ("project_id" IS NULL OR "area_id" IS NULL);

ALTER TABLE "tasks"
    ADD CONSTRAINT "tasks_whole_occurrence" CHECK (num_nonnulls("recurring_task_id", "occurrence", "scheduled_on") IN (0, 3)),
    ADD CONSTRAINT "tasks_occurrence_from_1" CHECK ("occurrence" >= 1),
    -- An occurrence has the day it was finished exactly when it is finished.
    ADD CONSTRAINT "tasks_finished_on_matches_completed_at" CHECK (("finished_on" IS NOT NULL) = ("recurring_task_id" IS NOT NULL AND "completed_at" IS NOT NULL)),
    -- Only an unfinished occurrence can be hidden.
    ADD CONSTRAINT "tasks_withdrawn_only_if_unfinished" CHECK ("withdrawn_at" IS NULL OR ("recurring_task_id" IS NOT NULL AND "completed_at" IS NULL)),
    -- An archived occurrence is always finished, so the open one is in sight.
    ADD CONSTRAINT "tasks_archived_occurrence_is_finished" CHECK ("recurring_task_id" IS NULL OR "archived_at" IS NULL OR "completed_at" IS NOT NULL);

-- At most one open occurrence. Checked after every statement, so finish or hide
-- one before showing another.
CREATE UNIQUE INDEX "tasks_one_open_occurrence" ON "tasks"("recurring_task_id")
    WHERE "completed_at" IS NULL AND "withdrawn_at" IS NULL;

-- Adds recurring tasks, and the new columns of tasks. The rest is the same.
CREATE OR REPLACE VIEW item_states AS
SELECT
    t.user_id,
    'task' AS item_type,
    t.id AS item_id,
    jsonb_build_object(
        'titleLength', event_text_length(t.title),
        'descriptionLength', event_text_length(t.description),
        'action', t.action,
        'status', t.status,
        'priority', t.priority,
        'dueDate', t.due_date,
        'projectId', t.project_id,
        'areaId', t.area_id,
        'completedAt', event_time(t.completed_at),
        'archivedAt', event_time(t.archived_at),
        'createdAt', event_time(t.created_at),
        'recurringTaskId', t.recurring_task_id,
        'occurrence', t.occurrence,
        'scheduledOn', t.scheduled_on,
        'finishedOn', t.finished_on,
        'withdrawnAt', event_time(t.withdrawn_at)
    ) AS state
FROM tasks t
UNION ALL
SELECT
    r.user_id,
    'recurring_task' AS item_type,
    r.id AS item_id,
    jsonb_build_object(
        'titleLength', event_text_length(r.title),
        'descriptionLength', event_text_length(r.description),
        'priority', r.priority,
        'projectId', r.project_id,
        'areaId', r.area_id,
        'repeatFrom', r.repeat_from,
        'repeatEvery', r.repeat_every,
        'repeatUnit', r.repeat_unit,
        'startsOn', r.starts_on,
        'pausedAt', event_time(r.paused_at),
        'archivedAt', event_time(r.archived_at),
        'createdAt', event_time(r.created_at)
    ) AS state
FROM recurring_tasks r
UNION ALL
SELECT
    p.user_id,
    'project' AS item_type,
    p.id AS item_id,
    jsonb_build_object(
        'nameLength', event_text_length(p.name),
        'descriptionLength', event_text_length(p.description),
        'status', p.status,
        'dueDate', p.due_date,
        'areaId', p.area_id,
        'archivedAt', event_time(p.archived_at),
        'createdAt', event_time(p.created_at)
    ) AS state
FROM projects p
UNION ALL
SELECT
    a.user_id,
    'area' AS item_type,
    a.id AS item_id,
    jsonb_build_object(
        'nameLength', event_text_length(a.name),
        'descriptionLength', event_text_length(a.description),
        'archivedAt', event_time(a.archived_at),
        'createdAt', event_time(a.created_at)
    ) AS state
FROM areas a
UNION ALL
SELECT
    b.user_id,
    'book' AS item_type,
    b.id AS item_id,
    jsonb_build_object(
        'titleLength', event_text_length(b.title),
        'authorLength', event_text_length(b.author),
        'descriptionLength', event_text_length(b.description),
        'status', b.status,
        'rating', b.rating,
        'startDate', b.start_date,
        'finishDate', b.finish_date,
        'areaIds', ARRAY(SELECT ba.area_id FROM book_areas ba WHERE ba.book_id = b.id ORDER BY ba.area_id),
        'archivedAt', event_time(b.archived_at),
        'createdAt', event_time(b.created_at)
    ) AS state
FROM books b
UNION ALL
SELECT
    n.user_id,
    'note' AS item_type,
    n.id AS item_id,
    jsonb_build_object(
        'titleLength', event_text_length(n.title),
        'descriptionLength', event_text_length(n.description),
        'projectId', n.project_id,
        'areaId', n.area_id,
        'archivedAt', event_time(n.archived_at),
        'createdAt', event_time(n.created_at)
    ) AS state
FROM notes n
UNION ALL
SELECT
    b.user_id,
    'birthday' AS item_type,
    b.id AS item_id,
    jsonb_build_object(
        'nameLength', event_text_length(b.name),
        'day', b.day,
        'month', b.month,
        'year', b.year,
        'archivedAt', event_time(b.archived_at),
        'createdAt', event_time(b.created_at)
    ) AS state
FROM birthdays b
UNION ALL
SELECT
    i.user_id,
    'image' AS item_type,
    i.id AS item_id,
    jsonb_build_object(
        'taskId', i.task_id,
        'projectId', i.project_id,
        'areaId', i.area_id,
        'bookId', i.book_id,
        'noteId', i.note_id,
        'width', i.width,
        'height', i.height,
        'sizeBytes', i.size_bytes,
        'createdAt', event_time(i.created_at),
        'deletedAt', event_time(i.deleted_at)
    ) AS state
FROM images i;
