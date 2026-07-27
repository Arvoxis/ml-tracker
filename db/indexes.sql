-- =============================================================================
-- 1. RUNS TABLE INDEXES
-- runs is the central table - most queries go through it
-- =============================================================================
 
-- Foreign key lookups - most queried columns
CREATE INDEX idx_runs_experiment_id
    ON public.runs(experiment_id);
 
CREATE INDEX idx_runs_user_id
    ON public.runs(user_id);
 
-- Status filtering - GET /runs?status=completed is very common
CREATE INDEX idx_runs_status
    ON public.runs(status);
 
-- DNA duplicate check - fires on every run creation
-- must be fast because it blocks the user before run starts
CREATE INDEX idx_runs_dna_hash
    ON public.runs(dna_hash);
 
-- Revival lineage - family tree traversal starts here
CREATE INDEX idx_runs_parent_run_id
    ON public.runs(parent_run_id);
 
-- Composite index - experiment + DNA together
-- the DNA check trigger queries both columns at once
-- faster than two separate indexes for this specific query
CREATE INDEX idx_runs_experiment_dna
    ON public.runs(experiment_id, dna_hash);
 
-- JSONB parameters - GIN index for containment queries
-- allows fast queries like: parameters @> '{"optimizer": "adam"}'
-- also used by NL search when filtering by parameter values
CREATE INDEX idx_runs_parameters_gin
    ON public.runs USING GIN(parameters);
 
 
-- =============================================================================
-- 2. METRICS TABLE INDEXES
-- metrics gets the most writes - one row per epoch per metric per run
-- alert engine trigger fires after every insert here
-- =============================================================================
 
-- Foreign key - every alert trigger does a lookup on this
CREATE INDEX idx_metrics_run_id
    ON public.metrics(run_id);
 
-- metric_name filtering - scoring queries filter by goal_metric
-- e.g. WHERE metric_name = 'accuracy'
CREATE INDEX idx_metrics_metric_name
    ON public.metrics(metric_name);
 
-- Composite unique index - run + epoch + metric_name
-- enforces the UNIQUE constraint and speeds up duplicate checks
-- also used by scoring to find the latest value per metric
CREATE UNIQUE INDEX idx_metrics_run_epoch_name
    ON public.metrics(run_id, epoch, metric_name);
 
 
-- =============================================================================
-- 3. ALERTS TABLE INDEXES
-- alerts are read frequently by the dashboard
-- also filtered by dismissed_at for active alerts view
-- =============================================================================
 
-- Foreign key lookups
CREATE INDEX idx_alerts_run_id
    ON public.alerts(run_id);
 
CREATE INDEX idx_alerts_experiment_id
    ON public.alerts(experiment_id);
 
-- user_id filter - active_alerts_view filters by user
CREATE INDEX idx_alerts_user_id
    ON public.alerts(user_id);
 
-- dismissed_at filter - active alerts = WHERE dismissed_at IS NULL
-- partial index only indexes undismissed alerts - smaller and faster
CREATE INDEX idx_alerts_active
    ON public.alerts(dismissed_at)
    WHERE dismissed_at IS NULL;
 
-- alert_type filter - frontend filters by type
CREATE INDEX idx_alerts_type
    ON public.alerts(alert_type);
 
 
-- =============================================================================
-- 4. SCORES TABLE INDEXES
-- leaderboard view reads from scores heavily
-- ordered by composite_score DESC for ranking
-- =============================================================================
 
CREATE INDEX idx_scores_run_id
    ON public.scores(run_id);
 
-- DESC order matches the leaderboard ORDER BY composite_score DESC
-- avoids a sort step in the leaderboard query
CREATE INDEX idx_scores_composite_desc
    ON public.scores(composite_score DESC);
 
 
-- =============================================================================
-- 5. ANNOTATIONS TABLE INDEXES
-- =============================================================================
 
CREATE INDEX idx_annotations_run_id
    ON public.annotations(run_id);
 
CREATE INDEX idx_annotations_user_id
    ON public.annotations(user_id);
 
 
-- =============================================================================
-- 6. GRAVEYARD TABLE INDEXES
-- =============================================================================
 
-- run_id is already UNIQUE so Postgres creates an index automatically
-- but adding explicitly for clarity and fast lookups
CREATE INDEX idx_graveyard_run_id
    ON public.graveyard(run_id);
 
-- archived_at - graveyard page orders by most recently archived
CREATE INDEX idx_graveyard_archived_at
    ON public.graveyard(archived_at DESC);
 
 
-- =============================================================================
-- 7. PROJECTS & EXPERIMENTS TABLE INDEXES
-- =============================================================================
 
CREATE INDEX idx_projects_user_id
    ON public.projects(user_id);
 
CREATE INDEX idx_experiments_project_id
    ON public.experiments(project_id);
 
 
-- =============================================================================
-- 8. METRIC WEIGHTS TABLE INDEXES
-- =============================================================================
 
-- experiment_id is already UNIQUE so auto-indexed
-- adding explicit index for clarity
CREATE INDEX idx_metric_weights_experiment_id
    ON public.metric_weights(experiment_id);
 
 
-- =============================================================================
-- 9. NL QUERY CACHE - HNSW VECTOR INDEX
-- This is the most important index for NL search performance
-- HNSW = Hierarchical Navigable Small World
-- Enables fast approximate nearest-neighbour search over embeddings
--
-- m = 16            number of connections per node (higher = better recall, more memory)
-- ef_construction = 64   build time accuracy (higher = better quality, slower build)
--
-- vector_cosine_ops = cosine similarity (standard for text embeddings)
-- =============================================================================
 
CREATE INDEX idx_nl_embedding_hnsw
    ON public.nl_query_cache
    USING hnsw(embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);
 
-- Also index query_text for exact match lookup
-- if same question asked again, skip the vector search entirely
CREATE INDEX idx_nl_query_text
    ON public.nl_query_cache(query_text);
 
 
-- =============================================================================
-- SUMMARY OF INDEXES
-- =============================================================================
--
-- runs         idx_runs_experiment_id, idx_runs_user_id, idx_runs_status,
--              idx_runs_dna_hash, idx_runs_parent_run_id,
--              idx_runs_experiment_dna (composite),
--              idx_runs_parameters_gin (GIN on JSONB)
--
-- metrics      idx_metrics_run_id, idx_metrics_metric_name,
--              idx_metrics_run_epoch_name (composite UNIQUE)
--
-- alerts       idx_alerts_run_id, idx_alerts_experiment_id,
--              idx_alerts_user_id, idx_alerts_active (partial),
--              idx_alerts_type
--
-- scores       idx_scores_run_id, idx_scores_composite_desc
--
-- annotations  idx_annotations_run_id, idx_annotations_user_id
--
-- graveyard    idx_graveyard_run_id, idx_graveyard_archived_at
--
-- projects     idx_projects_user_id
--
-- experiments  idx_experiments_project_id
--
-- metric_weights  idx_metric_weights_experiment_id
--
-- nl_query_cache  idx_nl_embedding_hnsw (HNSW vector),
--                 idx_nl_query_text