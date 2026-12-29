BEGIN;

-- The length that JavaScript gives, which counts emoji and some other
-- characters twice.
CREATE FUNCTION event_text_length(value TEXT) RETURNS INTEGER
LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(length(value) + length(regexp_replace(value, '[^\U00010000-\U0010FFFF]', '', 'g')), 0)
$$;

-- As JavaScript writes it, such as 2026-12-29T09:30:00.000Z.
CREATE FUNCTION event_time(value TIMESTAMPTZ) RETURNS TEXT
LANGUAGE sql STABLE AS $$
    SELECT to_char(value AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- What an event recorded now would say about each item. The same as `toState`
-- beside each service, so change both together. The tests compare them.
CREATE VIEW item_states AS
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
        'createdAt', event_time(t.created_at)
    ) AS state
FROM tasks t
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

-- Items that are not as their last event says, or have none. It should be empty.
-- Leaves out fields that did not exist when the event was recorded.
CREATE VIEW event_mismatches AS
SELECT i.item_type, i.item_id, i.state AS saved, e.state AS recorded
FROM item_states i
LEFT JOIN LATERAL (
    SELECT data -> 'state' AS state
    FROM events
    WHERE item_id = i.item_id AND item_type = i.item_type AND data ? 'state'
    ORDER BY id DESC
    LIMIT 1
) e ON TRUE
WHERE e.state IS NULL OR i.state || e.state <> i.state;

-- A starting point for items from before events began. Changes wait until this is
-- done, so that none is missed or recorded first.
LOCK TABLE tasks, projects, areas, books, book_areas, notes, images IN SHARE MODE;

INSERT INTO events (user_id, source, name, item_type, item_id, data)
SELECT user_id, 'system', item_type || '.snapshot', item_type, item_id, jsonb_build_object('state', state)
FROM item_states i
WHERE NOT EXISTS (SELECT 1 FROM events e WHERE e.item_id = i.item_id AND e.item_type = i.item_type);

COMMIT;
