-- CreateTable
CREATE TABLE "covers" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "project_id" UUID,
    "area_id" UUID,
    "note_id" UUID,
    "file_key" UUID NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL DEFAULT 50,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),
    "files_deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "covers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "covers_file_key_key" ON "covers"("file_key");

-- CreateIndex
CREATE INDEX "covers_user_id_idx" ON "covers"("user_id");

-- CreateIndex
CREATE INDEX "covers_project_id_idx" ON "covers"("project_id");

-- CreateIndex
CREATE INDEX "covers_area_id_idx" ON "covers"("area_id");

-- CreateIndex
CREATE INDEX "covers_note_id_idx" ON "covers"("note_id");

-- AddForeignKey
ALTER TABLE "covers" ADD CONSTRAINT "covers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "covers" ADD CONSTRAINT "covers_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "covers" ADD CONSTRAINT "covers_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "covers" ADD CONSTRAINT "covers_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "notes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API makes sure of these. The checks and indexes make sure that no other
-- code can break them. Prisma cannot express them in its schema.
ALTER TABLE "covers"
    ADD CONSTRAINT "covers_exactly_one_item" CHECK (num_nonnulls("project_id", "area_id", "note_id") = 1),
    ADD CONSTRAINT "covers_position_is_percentage" CHECK ("position" BETWEEN 0 AND 100),
    ADD CONSTRAINT "covers_files_deleted_only_with_cover" CHECK ("files_deleted_at" IS NULL OR "deleted_at" IS NOT NULL);

-- An item can have one cover, besides any that were removed or replaced.
CREATE UNIQUE INDEX "covers_one_per_project" ON "covers"("project_id") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "covers_one_per_area" ON "covers"("area_id") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "covers_one_per_note" ON "covers"("note_id") WHERE "deleted_at" IS NULL;

-- Adds covers. The rest is the same.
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
    c.user_id,
    'cover' AS item_type,
    c.id AS item_id,
    jsonb_build_object(
        'projectId', c.project_id,
        'areaId', c.area_id,
        'noteId', c.note_id,
        'width', c.width,
        'height', c.height,
        'sizeBytes', c.size_bytes,
        'position', c.position,
        'createdAt', event_time(c.created_at),
        'deletedAt', event_time(c.deleted_at)
    ) AS state
FROM covers c
UNION ALL
SELECT
    i.user_id,
    'attachment' AS item_type,
    i.id AS item_id,
    jsonb_build_object(
        'taskId', i.task_id,
        'projectId', i.project_id,
        'areaId', i.area_id,
        'bookId', i.book_id,
        'noteId', i.note_id,
        'nameLength', event_text_length(i.name),
        'mimeType', i.mime_type,
        'sizeBytes', i.size_bytes,
        'createdAt', event_time(i.created_at),
        'deletedAt', event_time(i.deleted_at)
    ) AS state
FROM attachments i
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
