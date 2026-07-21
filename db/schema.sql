-- ============================================================
-- ML Experiment Tracker — schema.sql
-- Person A owns this file
-- Run this entire file once on Supabase SQL editor
-- ============================================================


-- ============================================================
-- EXTENSIONS
-- ============================================================

-- pgvector for NL search embeddings (add in Week 4)
CREATE EXTENSION IF NOT EXISTS vector;


-- ============================================================
-- TABLE 1 — users
-- The people who log into the system
-- ============================================================

CREATE TABLE users (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name         TEXT NOT NULL,
    email        TEXT NOT NULL UNIQUE,
    role         TEXT NOT NULL DEFAULT 'researcher'
                 CHECK (role IN ('researcher', 'admin')),
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 2 — projects
-- Top level container — e.g. "Spam Classifier"
-- One user can have many projects
-- ============================================================

CREATE TABLE projects (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id)
                 ON DELETE CASCADE,
    name         TEXT NOT NULL,
    description  TEXT,
    domain       TEXT,
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 3 — experiments
-- A group of runs under a project
-- e.g. "Testing different learning rates"
-- ============================================================

CREATE TABLE experiments (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id    UUID NOT NULL REFERENCES projects(id)
                  ON DELETE CASCADE,
    name          TEXT NOT NULL,
    description   TEXT,
    goal_metric   TEXT NOT NULL DEFAULT 'accuracy',
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 4 — metric_weights
-- User defined weights per experiment for scoring
-- e.g. accuracy 60%, speed 25%, memory 15%
-- One row per experiment
-- ============================================================

CREATE TABLE metric_weights (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experiment_id     UUID NOT NULL UNIQUE
                      REFERENCES experiments(id)
                      ON DELETE CASCADE,
    accuracy_weight   FLOAT NOT NULL DEFAULT 0.6,
    speed_weight      FLOAT NOT NULL DEFAULT 0.25,
    memory_weight     FLOAT NOT NULL DEFAULT 0.15,
    updated_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- weights must always add up to 1
    CONSTRAINT weights_sum_to_one
        CHECK (
            ROUND((accuracy_weight + speed_weight + memory_weight)::NUMERIC, 5) = 1.0
        )
);


-- ============================================================
-- TABLE 5 — runs
-- One training session
-- Central table — almost everything links here
-- ============================================================

CREATE TABLE runs (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experiment_id        UUID NOT NULL REFERENCES experiments(id)
                         ON DELETE CASCADE,
    user_id              UUID NOT NULL REFERENCES users(id)
                         ON DELETE CASCADE,

    -- self referencing FK for revival lineage
    -- if this run was revived from a failed run,
    -- parent_run_id points to that original run
    parent_run_id        UUID REFERENCES runs(id)
                         ON DELETE SET NULL,

    status               TEXT NOT NULL DEFAULT 'running'
                         CHECK (status IN ('running', 'completed', 'failed')),

    -- parameters stored as flexible JSON
    -- e.g. {"learning_rate": 0.01, "epochs": 50, "optimizer": "adam"}
    parameters           JSONB,

    -- DNA fingerprint — hash of parameters
    -- used to detect duplicate configurations
    dna_hash             TEXT,

    -- is this run flagged as a statistical outlier
    is_rogue             BOOLEAN DEFAULT FALSE,

    -- scoring columns — merged here instead of separate table
    composite_score      FLOAT,
    weights_used         JSONB,
    score_calculated_at  TIMESTAMP WITH TIME ZONE,

    -- timing
    started_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at             TIMESTAMP WITH TIME ZONE,
    duration_seconds     FLOAT,

    created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 6 — metrics
-- Accuracy and loss logged per epoch per run
-- One run has many metric rows (one per epoch)
-- ============================================================

CREATE TABLE metrics (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id       UUID NOT NULL REFERENCES runs(id)
                 ON DELETE CASCADE,
    epoch        INTEGER NOT NULL,
    accuracy     FLOAT,
    loss         FLOAT,
    memory_mb    FLOAT,
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 7 — alerts
-- Auto generated warnings from triggers
-- e.g. accuracy dropped, duplicate config, duration spike
-- ============================================================

CREATE TABLE alerts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id         UUID REFERENCES runs(id)
                   ON DELETE CASCADE,
    experiment_id  UUID REFERENCES experiments(id)
                   ON DELETE CASCADE,
    alert_type     TEXT NOT NULL
                   CHECK (alert_type IN (
                       'accuracy_regression',
                       'duration_anomaly',
                       'duplicate_config',
                       'rogue_run'
                   )),
    message        TEXT NOT NULL,
    dismissed_at   TIMESTAMP WITH TIME ZONE,
    created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 8 — annotations
-- Team comments on a specific run
-- ============================================================

CREATE TABLE annotations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id      UUID NOT NULL REFERENCES runs(id)
                ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id)
                ON DELETE CASCADE,
    comment     TEXT NOT NULL,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ============================================================
-- TABLE 9 — graveyard
-- Failed runs archived here — never deleted
-- One run can only have one graveyard entry
-- ============================================================

CREATE TABLE graveyard (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id          UUID NOT NULL UNIQUE REFERENCES runs(id)
                    ON DELETE CASCADE,
    failure_reason  TEXT NOT NULL DEFAULT 'unspecified',
    archived_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);