-- How well would the titles of past tasks predict the area of a new one? This
-- is the free baseline that a suggestion from Claude would have to beat.
--
-- Paste it into Neon's SQL editor. It only reads, asks no LLM, and shows the
-- names of areas but no titles. Do not commit what it finds.

-- 1. How many tasks there are to learn from, and how many have no area.
SELECT
  CASE
    WHEN a.id IS NULL THEN '(no area)'
    WHEN a.archived_at IS NOT NULL THEN a.name || ' (archived)'
    ELSE a.name
  END AS area,
  count(*) AS tasks,
  count(*) FILTER (WHERE t.created_at > now() - interval '90 days') AS last_90_days
FROM tasks t
LEFT JOIN projects p ON p.id = t.project_id
LEFT JOIN areas a
  ON a.id = CASE WHEN t.project_id IS NULL THEN t.area_id ELSE p.area_id END
WHERE t.withdrawn_at IS NULL
  -- A recurring task counts once, however often it was due.
  AND (t.occurrence IS NULL OR t.occurrence = 1)
GROUP BY a.id
ORDER BY a.id IS NULL, tasks DESC;

-- 2. How often the suggestion is right for the newest 200 tasks. Each is
-- predicted only from tasks older than itself, as it would have been that day.
WITH labelled AS (
  SELECT
    t.user_id, t.title, t.project_id, a.id AS area_id, a.name AS area,
    row_number() OVER (ORDER BY t.created_at, t.id) AS position
  FROM tasks t
  LEFT JOIN projects p ON p.id = t.project_id
  -- A task in a project takes the project's area. One that is archived could
  -- not be suggested.
  JOIN areas a
    ON a.id = CASE WHEN t.project_id IS NULL THEN t.area_id ELSE p.area_id END
    AND a.archived_at IS NULL
  WHERE t.withdrawn_at IS NULL
    -- Otherwise the same title would be in what is learned from and tested.
    AND (t.occurrence IS NULL OR t.occurrence = 1)
),
tested AS (
  SELECT * FROM labelled ORDER BY position DESC LIMIT 200
),
predicted AS (
  SELECT
    tested.*, similar_titles.suggested_id, similar_titles.suggested,
    coalesce(similar_titles.confidence, 0) AS confidence, common.area_id AS common_id,
    EXISTS (
      SELECT FROM labelled earlier
      WHERE earlier.user_id = tested.user_id
        AND earlier.position < tested.position
        AND lower(trim(earlier.title)) = lower(trim(tested.title))
    ) AS is_repeat
  FROM tested
  -- The five most similar titles vote. Squaring makes one that is nearly the
  -- same count for more than several that are only a little alike.
  LEFT JOIN LATERAL (
    SELECT
      area_id AS suggested_id, area AS suggested,
      -- High only if the titles are close and agree on the area.
      max(closeness) * sum(closeness ^ 2) / sum(sum(closeness ^ 2)) OVER () AS confidence
    FROM (
      SELECT
        earlier.area_id, earlier.area,
        similarity(earlier.title, tested.title)::float8 AS closeness
      FROM labelled earlier
      WHERE earlier.user_id = tested.user_id
        AND earlier.position < tested.position
        AND similarity(earlier.title, tested.title) > 0
      ORDER BY closeness DESC, earlier.position DESC
      LIMIT 5
    ) nearest
    GROUP BY area_id, area
    ORDER BY sum(closeness ^ 2) DESC, area_id
    LIMIT 1
  ) similar_titles ON true
  LEFT JOIN LATERAL (
    SELECT area_id
    FROM labelled earlier
    WHERE earlier.user_id = tested.user_id AND earlier.position < tested.position
    GROUP BY area_id
    ORDER BY count(*) DESC, area_id
    LIMIT 1
  ) common ON true
),
results AS (
  SELECT
    1 AS part, 0::float8 AS threshold, 'Always the most common area' AS method,
    count(*) AS tasks, count(common_id) AS suggested,
    count(*) FILTER (WHERE common_id = area_id) AS correct
  FROM predicted
  UNION ALL
  SELECT
    groups.part, threshold,
    groups.name || CASE
      WHEN threshold = 0 THEN ', always suggesting'
      ELSE ', confidence of at least ' || threshold
    END,
    count(*),
    count(suggested_id) FILTER (WHERE confidence >= threshold),
    count(*) FILTER (WHERE confidence >= threshold AND suggested_id = area_id)
  FROM predicted
  CROSS JOIN unnest(ARRAY[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]::float8[]) AS threshold
  JOIN (
    VALUES (2, 'All tasks'), (3, 'Titles not used before'), (4, 'Tasks without a project')
  ) AS groups (part, name)
    ON groups.part = 2
    OR (groups.part = 3 AND NOT is_repeat)
    OR (groups.part = 4 AND project_id IS NULL)
  GROUP BY groups.part, groups.name, threshold
)
SELECT
  method, tasks, suggested, correct,
  round(100.0 * suggested / nullif(tasks, 0)) AS "suggested %",
  round(100.0 * correct / nullif(suggested, 0)) AS "right when suggested %",
  -- The 95% range (Wilson), because 200 tasks or fewer cannot say more.
  round((100 * (share + 1.92 / n - 1.96 * sqrt(share * (1 - share) / n + 0.9604 / n ^ 2))
    / (1 + 3.8416 / n))::numeric) AS "from %",
  round((100 * (share + 1.92 / n + 1.96 * sqrt(share * (1 - share) / n + 0.9604 / n ^ 2))
    / (1 + 3.8416 / n))::numeric) AS "to %"
FROM results
CROSS JOIN LATERAL (
  SELECT nullif(suggested, 0)::float8 AS n, correct::float8 / nullif(suggested, 0) AS share
) AS sample
ORDER BY part, threshold;

-- To see what it got wrong, which does show titles, replace everything from
-- "results AS (" on, and the comma before it, with:
--
-- SELECT title, area, suggested, round(confidence::numeric, 2) AS confidence
-- FROM predicted
-- WHERE suggested_id IS DISTINCT FROM area_id
-- ORDER BY predicted.confidence DESC;
