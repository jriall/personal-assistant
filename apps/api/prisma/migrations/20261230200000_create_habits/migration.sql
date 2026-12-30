-- CreateEnum
CREATE TYPE "HabitPeriod" AS ENUM ('day', 'week', 'month');

-- CreateEnum
CREATE TYPE "HabitPauseReason" AS ENUM ('paused', 'archived');

-- CreateTable
CREATE TABLE "habits" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "reason" TEXT,
    "unit" TEXT,
    "step" DECIMAL(9,2) NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "habits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habit_targets" (
    "habit_id" UUID NOT NULL,
    "starts_on" DATE NOT NULL,
    "amount" DECIMAL(9,2) NOT NULL,
    "period" "HabitPeriod" NOT NULL,

    CONSTRAINT "habit_targets_pkey" PRIMARY KEY ("habit_id","starts_on")
);

-- CreateTable
CREATE TABLE "habit_days" (
    "id" UUID NOT NULL,
    "habit_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(9,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "habit_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habit_pauses" (
    "id" UUID NOT NULL,
    "habit_id" UUID NOT NULL,
    "reason" "HabitPauseReason" NOT NULL,
    "starts_on" DATE NOT NULL,
    "resumed_on" DATE,

    CONSTRAINT "habit_pauses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "habits_user_id_created_at_idx" ON "habits"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "habit_days_habit_id_date_key" ON "habit_days"("habit_id", "date");

-- CreateIndex
CREATE INDEX "habit_pauses_habit_id_idx" ON "habit_pauses"("habit_id");

-- AddForeignKey
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_targets" ADD CONSTRAINT "habit_targets_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_days" ADD CONSTRAINT "habit_days_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_pauses" ADD CONSTRAINT "habit_pauses_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API makes sure of these. The checks make sure that no other code can
-- break them. Prisma cannot express them, or the index, in its schema.
ALTER TABLE "habits"
    ADD CONSTRAINT "habits_step_above_0" CHECK ("step" > 0),
    ADD CONSTRAINT "habits_step_1_without_unit" CHECK ("unit" IS NOT NULL OR "step" = 1);

ALTER TABLE "habit_targets"
    ADD CONSTRAINT "habit_targets_amount_above_0" CHECK ("amount" > 0);

ALTER TABLE "habit_days"
    ADD CONSTRAINT "habit_days_amount_from_0" CHECK ("amount" >= 0);

ALTER TABLE "habit_pauses"
    ADD CONSTRAINT "habit_pauses_resumed_after_start" CHECK ("resumed_on" >= "starts_on");

-- At most one that has not ended, for each reason.
CREATE UNIQUE INDEX "habit_pauses_one_open" ON "habit_pauses"("habit_id", "reason")
    WHERE "resumed_on" IS NULL;

-- Adds habits and their days. The rest is the same.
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
FROM images i
UNION ALL
SELECT
    n.user_id,
    'notification' AS item_type,
    n.id AS item_id,
    jsonb_build_object(
        'type', n.type,
        'createdAt', event_time(n.created_at),
        'dismissedAt', event_time(n.dismissed_at)
    ) AS state
FROM notifications n
UNION ALL
SELECT
    h.user_id,
    'habit' AS item_type,
    h.id AS item_id,
    jsonb_build_object(
        'nameLength', event_text_length(h.name),
        'reasonLength', event_text_length(h.reason),
        'unitLength', event_text_length(h.unit),
        'step', h.step,
        'targetAmount', t.amount,
        'targetPeriod', t.period,
        'targetStartsOn', t.starts_on,
        'pausedOn', (
            SELECT p.starts_on FROM habit_pauses p
            WHERE p.habit_id = h.id AND p.reason = 'paused' AND p.resumed_on IS NULL
        ),
        'archivedAt', event_time(h.archived_at),
        'createdAt', event_time(h.created_at)
    ) AS state
FROM habits h
LEFT JOIN LATERAL (
    SELECT * FROM habit_targets
    WHERE habit_id = h.id
    ORDER BY starts_on DESC
    LIMIT 1
) t ON TRUE
UNION ALL
SELECT
    h.user_id,
    'habit_day' AS item_type,
    d.id AS item_id,
    jsonb_build_object(
        'habitId', d.habit_id,
        'date', d.date,
        'amount', d.amount,
        'createdAt', event_time(d.created_at)
    ) AS state
FROM habit_days d
JOIN habits h ON h.id = d.habit_id;
