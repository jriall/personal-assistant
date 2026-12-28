-- Both come with PostgreSQL, and can be added without being a superuser.

-- Compares words by how many groups of three letters they share, to find
-- titles in spite of a spelling mistake.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Removes accents, so that "marquez" finds "Márquez".
CREATE EXTENSION IF NOT EXISTS unaccent;
