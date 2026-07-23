-- =============================================================================
-- ML Experiment Tracker — schema.sql
-- Person A owns this file
-- Run this in Supabase SQL Editor in order, top to bottom
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. EXTENSIONS
-- -----------------------------------------------------------------------------

-- pgvector: needed for NL search embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- uuid-ossp: needed for uuid_generate_v4() if used anywhere
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- =============================================================================
-- 1. USERS
-- References Supabase auth.users — do NOT generate your own UUID here.
-- Supabase creates the auth record first (via signup), then this row is
-- inserted to store extra profile data. The id must match auth.users.id.
-- =============================================================================

CREATE TABLE public.users (
    id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name        TEXT        NOT NULL,
    email       TEXT        NOT NULL UNIQUE,
    role        TEXT        NOT NULL DEFAULT 'researcher'
                            CHECK (role IN ('researcher', 'admin')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.users IS
    'Public profile table. id must match auth.users.id — never generate a separate UUID here.';

COMMENT ON COLUMN public.users.role IS
    'researcher = normal user, admin = sees all data across all users (bypasses RLS)';


-- =============================================================================
-- 2. PROJECTS
-- Top-level grouping. Each user can have many projects.
-- =============================================================================

CREATE TABLE public.projects (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name        TEXT        NOT NULL,
    description TEXT,
    domain      TEXT,                        -- e.g. NLP, Computer Vision, Tabular
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.projects IS
    'A project groups related experiments. Owned by one user.';


-- =============================================================================
-- 3. EXPERIMENTS
-- Lives inside a project. Groups a set of related runs with a shared goal.
-- =============================================================================

CREATE TABLE public.experiments (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id   UUID        NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    name         TEXT        NOT NULL,
    description  TEXT,
    goal_metric  TEXT        NOT NULL DEFAULT 'accuracy',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN public.experiments.goal_metric IS
    'The primary metric used to judge runs in this experiment, e.g. accuracy, f1_score.';


-- =============================================================================
-- 4. RUNS
-- One training session. Central table — most other tables reference this.
--
-- Status lifecycle:
--   pending → running → completed
--                     → failed → (graveyard)
--   failed runs can be revived → new run created with parent_run_id set
--   archived = soft-deleted, hidden from normal views but not destroyed
-- =============================================================================

CREATE TABLE public.runs (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    experiment_id       UUID        NOT NULL REFERENCES public.experiments(id) ON DELETE CASCADE,
    user_id             UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    name                TEXT        NOT NULL,          -- human-readable label, required for API
    description         TEXT,

    status              TEXT        NOT NULL DEFAULT 'pending'
                                    CHECK (status IN (
                                        'pending',     -- created, not yet started
                                        'running',     -- currently training
                                        'completed',   -- finished successfully
                                        'failed',      -- errored or manually marked failed
                                        'archived'     -- soft-deleted, hidden from normal views
                                    )),

    parent_run_id       UUID        REFERENCES public.runs(id) ON DELETE SET NULL,
    -- self-referencing FK: when a graveyard run is revived, the new run sets
    -- parent_run_id to the original run's id. This is how lineage is tracked.

    dna_hash            TEXT,
    -- SHA-256 hash of the run's parameters JSON (sorted keys).
    -- Computed by the backend before INSERT. Stored here so the DNA trigger
    -- can do a fast index lookup instead of re-hashing every time.

    memory_mb           NUMERIC(10,2),
    -- Peak memory usage in megabytes during training.
    -- Logged by the backend when the run completes.
    -- Used as one of the scoring inputs (speed_weight, memory_weight).

    started_at          TIMESTAMPTZ,
    ended_at            TIMESTAMPTZ,
    duration_seconds    NUMERIC(10,2),
    -- duration_seconds = EXTRACT(EPOCH FROM (ended_at - started_at))
    -- Computed and stored when run completes for fast scoring queries.

    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN public.runs.parent_run_id IS
    'Set when this run was revived from a failed/graveyard run. NULL for original runs.';

COMMENT ON COLUMN public.runs.dna_hash IS
    'SHA-256 of sorted parameters JSON. Backend computes this. Used by DNA duplicate trigger.';

COMMENT ON COLUMN public.runs.memory_mb IS
    'Peak memory usage logged by backend on run completion. Used in composite scoring.';


-- =============================================================================
-- 5. PARAMETERS
-- Key-value pairs logged per run.
-- One row per parameter (long format for flexibility).
-- e.g. (run_id, 'learning_rate', '0.001')
--      (run_id, 'batch_size',    '32')
--      (run_id, 'optimizer',     'adam')
-- =============================================================================

CREATE TABLE public.parameters (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id      UUID        NOT NULL REFERENCES public.runs(id) ON DELETE CASCADE,
    key         TEXT        NOT NULL,
    value       TEXT        NOT NULL,   -- stored as text, cast on read
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (run_id, key)  -- one value per key per run
);

COMMENT ON TABLE public.parameters IS
    'Long-format parameter store. One row per key-value pair per run. '
    'Flexible — supports any parameter name without schema changes.';


-- =============================================================================
-- 6. METRICS
-- Training metrics logged per epoch per run.
-- Long format — one row per (run, epoch, metric_name, metric_value).
--
-- WHY LONG FORMAT:
--   Wide format (accuracy NUMERIC, loss NUMERIC, ...) breaks the moment
--   someone logs a custom metric like f1_score or precision_at_k.
--   Long format stores any metric name without schema changes.
--
-- Example rows:
--   (run_id, 1, 'accuracy', 0.65)
--   (run_id, 1, 'loss',     0.89)
--   (run_id, 2, 'accuracy', 0.71)
--   (run_id, 2, 'loss',     0.74)
-- =============================================================================

CREATE TABLE public.metrics (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id       UUID        NOT NULL REFERENCES public.runs(id) ON DELETE CASCADE,
    epoch        INTEGER     NOT NULL CHECK (epoch >= 1),
    metric_name  TEXT        NOT NULL,   -- e.g. 'accuracy', 'loss', 'f1_score'
    metric_value NUMERIC     NOT NULL,
    logged_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (run_id, epoch, metric_name)  -- no duplicate metric for same run+epoch
);

COMMENT ON TABLE public.metrics IS
    'Long-format metrics. One row per (run, epoch, metric_name). '
    'Supports any metric name — accuracy, loss, f1, precision, recall, etc.';

COMMENT ON COLUMN public.metrics.metric_name IS
    'Name of the metric being logged. Must match experiment.goal_metric for scoring.';


-- =============================================================================
-- 7. ALERTS
-- Inserted automatically by triggers — never by application code.
-- alert_type tells you which trigger fired.
-- =============================================================================

CREATE TABLE public.alerts (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id        UUID        NOT NULL REFERENCES public.runs(id) ON DELETE CASCADE,
    experiment_id UUID        NOT NULL REFERENCES public.experiments(id) ON DELETE CASCADE,
    user_id       UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    -- user_id needed so active_alerts_view can filter by user
    -- also needed for RLS policies

    alert_type    TEXT        NOT NULL
                              CHECK (alert_type IN (
                                  'accuracy_regression',   -- accuracy dropped below personal best
                                  'duration_anomaly',      -- run taking 3x longer than average
                                  'duplicate_dna',         -- same parameter hash already exists
                                  'rogue_run'              -- 3+ stddev from experiment mean
                              )),
    message       TEXT        NOT NULL,
    dismissed_at  TIMESTAMPTZ,           -- NULL = active alert, non-NULL = dismissed by user
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.alerts IS
    'Populated only by Postgres triggers. Application code only reads and dismisses alerts.';

COMMENT ON COLUMN public.alerts.dismissed_at IS
    'NULL means the alert is active and visible. Set to NOW() when user dismisses it.';


-- =============================================================================
-- 8. ANNOTATIONS
-- Team comments on a specific run.
-- =============================================================================

CREATE TABLE public.annotations (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id      UUID        NOT NULL REFERENCES public.runs(id) ON DELETE CASCADE,
    user_id     UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    comment     TEXT        NOT NULL CHECK (LENGTH(TRIM(comment)) > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.annotations IS
    'User comments on runs. Supports team collaboration on experiment results.';


-- =============================================================================
-- 9. GRAVEYARD
-- Failed runs are automatically moved here by the auto-archive trigger.
-- One row per failed run — enforced by UNIQUE on run_id.
-- =============================================================================

CREATE TABLE public.graveyard (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id          UUID        NOT NULL UNIQUE REFERENCES public.runs(id) ON DELETE CASCADE,
    failure_reason  TEXT        NOT NULL DEFAULT 'Unknown failure',
    -- NOT NULL enforced — every graveyard entry must have a reason
    -- default is set so the auto-archive trigger can insert without reason
    -- user can update failure_reason later from the UI
    archived_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.graveyard IS
    'Archive of failed runs. Auto-populated by trigger. failure_reason can be updated by user.';

COMMENT ON COLUMN public.graveyard.failure_reason IS
    'NOT NULL — every graveyard entry must have a reason. '
    'Default is Unknown failure so the trigger can insert without requiring a reason.';


-- =============================================================================
-- 10. METRIC WEIGHTS
-- Per-experiment weights used to compute composite scores.
-- Weights must sum to 1.0 — enforced by CHECK constraint.
-- =============================================================================

CREATE TABLE public.metric_weights (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    experiment_id    UUID        NOT NULL UNIQUE REFERENCES public.experiments(id) ON DELETE CASCADE,
    accuracy_weight  NUMERIC(4,3) NOT NULL DEFAULT 0.600 CHECK (accuracy_weight  BETWEEN 0 AND 1),
    speed_weight     NUMERIC(4,3) NOT NULL DEFAULT 0.250 CHECK (speed_weight     BETWEEN 0 AND 1),
    memory_weight    NUMERIC(4,3) NOT NULL DEFAULT 0.150 CHECK (memory_weight    BETWEEN 0 AND 1),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- weights must sum to 1.0 (allows tiny floating point tolerance)
    CONSTRAINT weights_sum_to_one
        CHECK (ABS((accuracy_weight + speed_weight + memory_weight) - 1.0) < 0.001)
);

COMMENT ON TABLE public.metric_weights IS
    'Scoring weights per experiment. accuracy+speed+memory must sum to 1.0. '
    'Defaults: accuracy 60%, speed 25%, memory 15%.';

COMMENT ON COLUMN public.metric_weights.speed_weight IS
    'Speed score is derived from duration_seconds on the runs table. '
    'Lower duration = higher speed score. Normalised across runs in the experiment.';

COMMENT ON COLUMN public.metric_weights.memory_weight IS
    'Memory score is derived from memory_mb on the runs table. '
    'Lower memory = higher memory score. Normalised across runs in the experiment.';


-- =============================================================================
-- 11. SCORES
-- One row per completed run. Populated by the scoring stored procedure,
-- which is called automatically by the score trigger on run completion.
-- =============================================================================

CREATE TABLE public.scores (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id           UUID        NOT NULL UNIQUE REFERENCES public.runs(id) ON DELETE CASCADE,
    composite_score  NUMERIC(6,4) NOT NULL CHECK (composite_score BETWEEN 0 AND 1),
    accuracy_score   NUMERIC(6,4) NOT NULL CHECK (accuracy_score  BETWEEN 0 AND 1),
    speed_score      NUMERIC(6,4) NOT NULL CHECK (speed_score     BETWEEN 0 AND 1),
    memory_score     NUMERIC(6,4) NOT NULL CHECK (memory_score    BETWEEN 0 AND 1),
    weights_snapshot JSONB        NOT NULL,
    -- snapshot of metric_weights at the time of scoring
    -- stored so if weights change later, we know what weights produced this score
    calculated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.scores IS
    'Composite score per completed run. Populated by scoring stored procedure via trigger.';

COMMENT ON COLUMN public.scores.weights_snapshot IS
    'JSONB copy of metric_weights at scoring time. '
    'Allows historical score audit even if weights are changed later.';


-- =============================================================================
-- 12. NL QUERY CACHE
-- Caches past natural language queries and their generated SQL.
-- embedding column stores the vector representation of the query text
-- for semantic similarity lookup via HNSW index.
-- =============================================================================

CREATE TABLE public.nl_query_cache (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    query_text     TEXT        NOT NULL,
    embedding      vector(1536) NOT NULL,
    -- 1536 dimensions = OpenAI text-embedding-ada-002 / Ollama nomic-embed-text
    -- adjust dimension if using a different embedding model
    generated_sql  TEXT        NOT NULL,
    executed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.nl_query_cache IS
    'Cache of past NL queries and their generated SQL. '
    'HNSW index on embedding enables semantic similarity lookup — '
    'if user asks a similar question again, we skip the LLM call.';

COMMENT ON COLUMN public.nl_query_cache.embedding IS
    '1536-dim vector from Ollama nomic-embed-text (or compatible model). '
    'Change dimension here if you switch embedding models.';


-- =============================================================================
-- SUMMARY OF TABLES
-- =============================================================================
--
--  public.users              — user profiles, references auth.users(id)
--  public.projects           — top-level grouping owned by a user
--  public.experiments        — groups runs, has goal_metric
--  public.runs               — one training session, central table
--  public.parameters         — long-format key-value pairs per run
--  public.metrics            — long-format metric values per run per epoch
--  public.alerts             — auto-inserted by triggers, read by frontend
--  public.annotations        — team comments on runs
--  public.graveyard          — archive of failed runs (failure_reason NOT NULL)
--  public.metric_weights     — per-experiment scoring weights (sum to 1.0)
--  public.scores             — composite score per completed run
--  public.nl_query_cache     — NL query cache with pgvector embedding
--
-- NEXT FILES TO WRITE (in this order):
--   indexes.sql       — B-tree, GIN, HNSW indexes
--   triggers.sql      — alert engine, rogue detector, DNA check, auto-archive, score
--   procedures.sql    — scoring, revival, leaderboard recalc, lineage
--   views.sql         — leaderboard materialised view, experiment summary, active alerts
--   seed.sql          — demo data for viva (write this last)
--
-- =============================================================================