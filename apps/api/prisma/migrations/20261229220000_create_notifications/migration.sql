-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dismissed_at" TIMESTAMPTZ(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notifications_user_id_key_key" ON "notifications"("user_id", "key");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Adds notifications. The rest is the same.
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
FROM notifications n;
