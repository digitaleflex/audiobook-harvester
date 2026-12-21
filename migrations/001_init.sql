-- ============================================================
-- 001_init.sql — audiobook-harvester core schema
-- Tables: books, book_files, sync_logs
-- Extras: full-text search (tsvector generated column), updated_at triggers.
-- Note: the pg-boss queue schema ("pgboss") is created automatically
--       by the worker when it starts.
-- ============================================================

-- ===== books =====
CREATE TABLE books (
  id               bigserial   PRIMARY KEY,
  source           text        NOT NULL CHECK (source ~ '^[a-z0-9_]+$'),
  external_id      text        NOT NULL,
  title            text        NOT NULL,
  authors          jsonb       NOT NULL DEFAULT '[]'::jsonb,
  language         text        NOT NULL DEFAULT '',
  description      text        NOT NULL DEFAULT '',
  duration_seconds integer     NOT NULL DEFAULT 0,
  license          text,
  cover_url        text,
  source_url       text,
  status           text        NOT NULL DEFAULT 'indexed'
                   CHECK (status IN ('indexed', 'queued', 'downloading', 'downloaded', 'failed')),
  local_path       text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT books_source_external_id_key UNIQUE (source, external_id)
);

COMMENT ON TABLE books IS 'Indexed audiobooks — one row per (source, external_id).';
COMMENT ON COLUMN books.source IS 'Adapter id: librivox, archive, ... (extensible).';
COMMENT ON COLUMN books.external_id IS 'Source-specific identifier (LibriVox numeric id, IA identifier, ...).';
COMMENT ON COLUMN books.status IS 'indexed | queued | downloading | downloaded | failed';

-- Full-text search: title & authors weighted A, description B.
-- 'simple' dictionary = language-agnostic (no stemming), works for FR/EN/multilingual catalogs.
ALTER TABLE books ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(authors::text, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B')
  ) STORED;

CREATE INDEX books_search_vector_idx ON books USING gin (search_vector);
CREATE INDEX books_status_idx        ON books (status);
CREATE INDEX books_language_idx      ON books (language);
CREATE INDEX books_source_idx        ON books (source);
CREATE INDEX books_updated_at_idx    ON books (updated_at DESC);

-- ===== book_files (chapters / tracks) =====
CREATE TABLE book_files (
  id               bigserial   PRIMARY KEY,
  book_id          bigint      NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  track_number     integer     NOT NULL CHECK (track_number >= 0),
  title            text        NOT NULL DEFAULT '',
  remote_url       text        NOT NULL,
  file_size_bytes  bigint      CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  local_filename   text,
  status           text        NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'downloading', 'completed', 'failed')),
  downloaded_bytes bigint      NOT NULL DEFAULT 0,
  error_message    text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT book_files_book_track_key UNIQUE (book_id, track_number)
);

COMMENT ON TABLE book_files IS 'Chapters / tracks of a book, downloaded one by one.';

CREATE INDEX book_files_book_id_idx ON book_files (book_id);
CREATE INDEX book_files_status_idx  ON book_files (status);

-- ===== sync_logs (indexing runs) =====
CREATE TABLE sync_logs (
  id            bigserial   PRIMARY KEY,
  source        text        NOT NULL,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz,
  items_found   integer     NOT NULL DEFAULT 0,
  items_added   integer     NOT NULL DEFAULT 0,
  items_updated integer     NOT NULL DEFAULT 0,
  status        text        NOT NULL DEFAULT 'running'
                CHECK (status IN ('running', 'success', 'failed')),
  error_message text
);

COMMENT ON TABLE sync_logs IS 'One row per indexing run of a given source.';

-- ===== updated_at maintenance =====
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_books_set_updated_at
  BEFORE UPDATE ON books
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_book_files_set_updated_at
  BEFORE UPDATE ON book_files
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
