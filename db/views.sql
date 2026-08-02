-- =============================================================================
-- What this file does:
--   Contains 3 views that the backend queries directly.
--   Views are pre-written SELECT queries saved by name.
--   Person B queries these via supabase.from('view_name').select()
--
-- View 1: leaderboard_view        - ranked runs by composite score
-- View 2: experiment_summary_view - totals and best stats per experiment
-- View 3: active_alerts_view      - undismissed alerts with run details
--
-- Why materialised view for leaderboard:
--   A regular view re-runs the query every time it is called.
--   A materialised view stores the result as a table — much faster.
--   We refresh it manually after scoring runs or changing weights.
-- =============================================================================
 
 
-- =============================================================================
-- VIEW 1 - leaderboard_view (MATERIALISED)
-- Queried by: GET /experiments/{id}/leaderboard
-- Purpose: Show all completed runs in an experiment ranked by composite score.
--
-- Columns returned (matches API contract §1.7):
--   rank            - 1 = best score in experiment
--   run_id          - uuid of the run
--   run_name        - human readable name
--   composite_score - weighted total score
--   accuracy_score  - normalised accuracy component
--   speed_score     - normalised speed component
--   memory_score    - normalised memory component
--   duration_seconds- how long the run took
--   is_rogue        - true if a rogue_run alert exists for this run
--   experiment_id   - for filtering by experiment
--   user_id         - for RLS filtering
--   calculated_at   - when score was last calculated
-- =============================================================================
 
CREATE MATERIALIZED VIEW public.leaderboard_view AS
SELECT
    RANK() OVER (
        PARTITION BY r.experiment_id
        ORDER BY s.composite_score DESC
    )::integer                          AS rank,
    r.id                                AS run_id,
    r.name                              AS run_name,
    r.experiment_id                     AS experiment_id,
    r.user_id                           AS user_id,
    s.composite_score                   AS composite_score,
    s.accuracy_score                    AS accuracy_score,
    s.speed_score                       AS speed_score,
    s.memory_score                      AS memory_score,
    r.duration_seconds                  AS duration_seconds,
    s.calculated_at                     AS calculated_at,
    -- is_rogue: true if a rogue_run alert exists for this run
    EXISTS (
        SELECT 1
        FROM public.alerts a
        WHERE a.run_id     = r.id
          AND a.alert_type = 'rogue_run'
    )                                   AS is_rogue
FROM public.runs r
INNER JOIN public.scores s ON s.run_id = r.id
WHERE r.status = 'completed'
WITH DATA;
 
-- Index on leaderboard_view for fast experiment filtering
CREATE UNIQUE INDEX idx_leaderboard_view_run_id
    ON public.leaderboard_view(run_id);
 
CREATE INDEX idx_leaderboard_view_experiment
    ON public.leaderboard_view(experiment_id, composite_score DESC);
 
CREATE INDEX idx_leaderboard_view_user
    ON public.leaderboard_view(user_id);
 
 
-- =============================================================================
-- REFRESH FUNCTION for leaderboard_view
-- Called after scoring runs or changing weights.
-- Person B calls this via supabase.rpc('refresh_leaderboard')
-- after calculate_experiment_scores or recalculate_leaderboard completes.
-- =============================================================================
 
CREATE OR REPLACE FUNCTION public.refresh_leaderboard()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY public.leaderboard_view;
END;
$$;
 
 
-- =============================================================================
-- VIEW 2 - experiment_summary_view (REGULAR VIEW)
-- Queried by: GET /experiments/{id} and GET /experiments (list)
-- Purpose: Show aggregate stats for each experiment.
--          Used on the dashboard to show experiment cards.
--
-- Columns returned:
--   experiment_id    - uuid
--   experiment_name  - name of experiment
--   project_id       - for filtering
--   user_id          - for RLS
--   goal_metric      - e.g. accuracy
--   total_runs       - all runs including pending/failed
--   completed_runs   - only completed runs
--   failed_runs      - only failed runs
--   running_runs     - currently running
--   pending_runs     - not yet started
--   best_accuracy    - highest final accuracy across completed runs
--   avg_accuracy     - average final accuracy across completed runs
--   best_score       - highest composite score across completed runs
--   last_run_at      - most recent run created_at
-- =============================================================================
 
CREATE OR REPLACE VIEW public.experiment_summary_view AS
SELECT
    e.id                                AS experiment_id,
    e.name                              AS experiment_name,
    e.project_id                        AS project_id,
    p.user_id                           AS user_id,
    e.goal_metric                       AS goal_metric,
    e.created_at                        AS created_at,
 
    -- Run counts
    COUNT(r.id)                         AS total_runs,
    COUNT(r.id) FILTER (
        WHERE r.status = 'completed'
    )                                   AS completed_runs,
    COUNT(r.id) FILTER (
        WHERE r.status = 'failed'
    )                                   AS failed_runs,
    COUNT(r.id) FILTER (
        WHERE r.status = 'running'
    )                                   AS running_runs,
    COUNT(r.id) FILTER (
        WHERE r.status = 'pending'
    )                                   AS pending_runs,
 
    -- Best and average accuracy across completed runs
    MAX(final_metrics.final_accuracy)   AS best_accuracy,
    AVG(final_metrics.final_accuracy)   AS avg_accuracy,
 
    -- Best composite score
    MAX(s.composite_score)              AS best_score,
 
    -- Most recent run
    MAX(r.created_at)                   AS last_run_at
 
FROM public.experiments e
JOIN public.projects p ON p.id = e.project_id
 
LEFT JOIN public.runs r ON r.experiment_id = e.id
 
-- Subquery to get final accuracy per run (last epoch)
LEFT JOIN (
    SELECT DISTINCT ON (m.run_id)
        m.run_id,
        m.metric_value AS final_accuracy
    FROM public.metrics m
    WHERE m.metric_name = 'accuracy'
    ORDER BY m.run_id, m.epoch DESC
) AS final_metrics ON final_metrics.run_id = r.id
                   AND r.status = 'completed'
 
LEFT JOIN public.scores s ON s.run_id = r.id
 
GROUP BY
    e.id,
    e.name,
    e.project_id,
    p.user_id,
    e.goal_metric,
    e.created_at;
 
 
-- =============================================================================
-- VIEW 3 - active_alerts_view (REGULAR VIEW)
-- Queried by: GET /alerts
-- Purpose: Show all undismissed alerts with run and experiment context.
--          Filters out dismissed alerts (dismissed_at IS NOT NULL).
--
-- Columns returned:
--   alert_id        - uuid of the alert
--   alert_type      - accuracy_regression / duration_anomaly / duplicate_dna / rogue_run
--   message         - human readable alert message
--   created_at      - when alert was created
--   run_id          - which run triggered it
--   run_name        - human readable run name
--   experiment_id   - which experiment
--   experiment_name - human readable experiment name
--   user_id         - for RLS filtering
-- =============================================================================
 
CREATE OR REPLACE VIEW public.active_alerts_view AS
SELECT
    a.id                AS alert_id,
    a.alert_type        AS alert_type,
    a.message           AS message,
    a.created_at        AS created_at,
    a.run_id            AS run_id,
    r.name              AS run_name,
    a.experiment_id     AS experiment_id,
    e.name              AS experiment_name,
    a.user_id           AS user_id
FROM public.alerts a
JOIN public.runs r        ON r.id = a.run_id
JOIN public.experiments e ON e.id = a.experiment_id
WHERE a.dismissed_at IS NULL
ORDER BY a.created_at DESC;
 
 
-- =============================================================================
-- SUMMARY
-- =============================================================================
--
-- View 1: leaderboard_view (MATERIALISED)
--   Joins runs + scores
--   RANK() window function per experiment ordered by composite_score DESC
--   is_rogue derived from alerts table
--   Refresh with: SELECT public.refresh_leaderboard()
--   Indexes: on run_id (unique), experiment_id+score, user_id
--
-- View 2: experiment_summary_view (REGULAR)
--   Aggregates per experiment: run counts, best/avg accuracy, best score
--   Joins experiments + projects + runs + metrics + scores
--   Re-runs query every call (always fresh data)
--
-- View 3: active_alerts_view (REGULAR)
--   Filters WHERE dismissed_at IS NULL
--   Joins alerts + runs + experiments for human readable context
--   Ordered by created_at DESC (newest first)
-- =============================================================================