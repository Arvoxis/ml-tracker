-- =============================================================================
-- What this file does:
--   Contains 6 stored procedures called by Person B via supabase.rpc()
--   Parameter names must match API contracts exactly - Person B depends on these.
--
-- Procedure 1: check_parameter_dna        - DNA duplicate check before run creation
-- Procedure 2: calculate_experiment_scores - Score all completed runs in experiment
-- Procedure 3: recalculate_leaderboard    - Re-score when weights change
-- Procedure 4: revive_run                 - Create new run from graveyard entry
-- Procedure 5: get_run_lineage            - Recursive CTE family tree traversal
-- Procedure 6: compare_runs              - Side by side diff of two runs
-- =============================================================================


-- =============================================================================
-- PROCEDURE 1 - check_parameter_dna
-- Called by: POST /runs/check-dna
-- Purpose: Compute SHA256 hash of incoming parameters, check if it already
--          exists in the experiment. Return duplicate status and original run.
--
-- Parameters:
--   p_experiment_id uuid  - experiment to check within
--   p_parameters    jsonb - parameter set to hash and check
--
-- Returns: table(
--   dna_hash        text,
--   duplicate       boolean,
--   run_id          uuid,       - NULL if no duplicate
--   created_at      timestamptz,- NULL if no duplicate
--   composite_score numeric     - NULL if no duplicate or unscored
-- )
--
-- Note: Uses pgcrypto for SHA256. Parameters are sorted by key before
--       hashing to ensure consistent results regardless of key order.
--       This matches what Person B does in Python (json.dumps sort_keys=True).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.check_parameter_dna(
    p_experiment_id uuid,
    p_parameters    jsonb
)
RETURNS TABLE (
    dna_hash        text,
    duplicate       boolean,
    run_id          uuid,
    created_at      timestamptz,
    composite_score numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    v_hash          text;
    v_existing_run  RECORD;
BEGIN
    -- Compute SHA256 hash of parameters
    -- encode(..., 'hex') gives us a hex string like Python's hexdigest()
    v_hash := encode(
        digest(p_parameters::text, 'sha256'),
        'hex'
    );

    -- Look for existing run with same hash in this experiment
    SELECT
        r.id,
        r.created_at,
        s.composite_score
    INTO v_existing_run
    FROM public.runs r
    LEFT JOIN public.scores s ON s.run_id = r.id
    WHERE r.experiment_id = p_experiment_id
      AND r.dna_hash      = v_hash
      AND r.status        NOT IN ('failed', 'archived')
    ORDER BY r.created_at ASC
    LIMIT 1;

    IF v_existing_run.id IS NOT NULL THEN
        -- Duplicate found
        RETURN QUERY SELECT
            v_hash,
            true,
            v_existing_run.id,
            v_existing_run.created_at,
            v_existing_run.composite_score;
    ELSE
        -- No duplicate
        RETURN QUERY SELECT
            v_hash,
            false,
            NULL::uuid,
            NULL::timestamptz,
            NULL::numeric;
    END IF;
END;
$$;


-- =============================================================================
-- PROCEDURE 2 - calculate_experiment_scores
-- Called by: PATCH /runs/{id}/complete AND PUT /experiments/{id}/weights
--            Also called automatically by trg_score_trigger
-- Purpose: Score ALL completed runs in an experiment.
--          Speed and memory scores are normalised across runs so we must
--          re-score the whole experiment every time, not just one run.
--
-- Parameters:
--   p_experiment_id uuid - experiment to score
--
-- Returns: integer - number of runs scored
--
-- Scoring formula:
--   accuracy_score = run's final accuracy (already 0-1)
--   speed_score    = 1 - normalised(duration_seconds)  [lower duration = higher score]
--   memory_score   = 1 - normalised(memory_mb)         [lower memory = higher score]
--   composite_score = (accuracy_score * accuracy_weight)
--                   + (speed_score    * speed_weight)
--                   + (memory_score   * memory_weight)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.calculate_experiment_scores(
    p_experiment_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_weights           RECORD;
    v_min_duration      numeric;
    v_max_duration      numeric;
    v_min_memory        numeric;
    v_max_memory        numeric;
    v_run               RECORD;
    v_final_accuracy    numeric;
    v_accuracy_score    numeric;
    v_speed_score       numeric;
    v_memory_score      numeric;
    v_composite_score   numeric;
    v_rows_scored       integer := 0;
    v_weights_snapshot  jsonb;
BEGIN
    -- Get metric weights for this experiment
    -- If no weights exist, use defaults
    SELECT
        COALESCE(accuracy_weight, 0.600),
        COALESCE(speed_weight,    0.250),
        COALESCE(memory_weight,   0.150)
    INTO v_weights
    FROM public.metric_weights
    WHERE experiment_id = p_experiment_id;

    -- If no weights row exists at all, use defaults
    IF NOT FOUND THEN
        v_weights.coalesce := 0.600;
        SELECT 0.600, 0.250, 0.150
        INTO v_weights;
    END IF;

    -- Store weights as JSONB for snapshot
    v_weights_snapshot := jsonb_build_object(
        'accuracy', v_weights.coalesce,
        'speed',    0.250,
        'memory',   0.150
    );

    -- Get weights properly
    SELECT
        COALESCE(mw.accuracy_weight, 0.600) as accuracy_weight,
        COALESCE(mw.speed_weight,    0.250) as speed_weight,
        COALESCE(mw.memory_weight,   0.150) as memory_weight
    INTO v_weights
    FROM public.metric_weights mw
    WHERE mw.experiment_id = p_experiment_id;

    IF NOT FOUND THEN
        v_weights.accuracy_weight := 0.600;
        v_weights.speed_weight    := 0.250;
        v_weights.memory_weight   := 0.150;
    END IF;

    v_weights_snapshot := jsonb_build_object(
        'accuracy', v_weights.accuracy_weight,
        'speed',    v_weights.speed_weight,
        'memory',   v_weights.memory_weight
    );

    -- Get min/max duration across completed runs for normalisation
    SELECT
        MIN(duration_seconds),
        MAX(duration_seconds)
    INTO v_min_duration, v_max_duration
    FROM public.runs
    WHERE experiment_id = p_experiment_id
      AND status        = 'completed'
      AND duration_seconds IS NOT NULL;

    -- Get min/max memory across completed runs for normalisation
    SELECT
        MIN(memory_mb),
        MAX(memory_mb)
    INTO v_min_memory, v_max_memory
    FROM public.runs
    WHERE experiment_id = p_experiment_id
      AND status        = 'completed'
      AND memory_mb     IS NOT NULL;

    -- Loop through all completed runs and score each one
    FOR v_run IN
        SELECT r.id, r.duration_seconds, r.memory_mb, r.user_id
        FROM public.runs r
        WHERE r.experiment_id = p_experiment_id
          AND r.status        = 'completed'
    LOOP
        -- Get final accuracy (last epoch value)
        SELECT metric_value
        INTO v_final_accuracy
        FROM public.metrics
        WHERE run_id      = v_run.id
          AND metric_name = 'accuracy'
        ORDER BY epoch DESC
        LIMIT 1;

        -- Skip run if no accuracy logged
        IF v_final_accuracy IS NULL THEN
            CONTINUE;
        END IF;

        -- Accuracy score: already between 0 and 1
        v_accuracy_score := LEAST(GREATEST(v_final_accuracy, 0), 1);

        -- Speed score: normalise duration (lower = better = higher score)
        IF v_max_duration IS NULL OR v_max_duration = v_min_duration THEN
            v_speed_score := 1.0;
        ELSIF v_run.duration_seconds IS NULL THEN
            v_speed_score := 0.5;
        ELSE
            v_speed_score := 1.0 - (
                (v_run.duration_seconds - v_min_duration) /
                NULLIF(v_max_duration - v_min_duration, 0)
            );
        END IF;

        -- Memory score: normalise memory_mb (lower = better = higher score)
        IF v_max_memory IS NULL OR v_max_memory = v_min_memory THEN
            v_memory_score := 1.0;
        ELSIF v_run.memory_mb IS NULL THEN
            v_memory_score := 0.5;
        ELSE
            v_memory_score := 1.0 - (
                (v_run.memory_mb - v_min_memory) /
                NULLIF(v_max_memory - v_min_memory, 0)
            );
        END IF;

        -- Clamp all scores between 0 and 1
        v_speed_score  := LEAST(GREATEST(v_speed_score,  0), 1);
        v_memory_score := LEAST(GREATEST(v_memory_score, 0), 1);

        -- Compute weighted composite score
        v_composite_score :=
            (v_accuracy_score * v_weights.accuracy_weight) +
            (v_speed_score    * v_weights.speed_weight)    +
            (v_memory_score   * v_weights.memory_weight);

        v_composite_score := LEAST(GREATEST(v_composite_score, 0), 1);

        -- Upsert into scores table
        INSERT INTO public.scores (
            run_id,
            composite_score,
            accuracy_score,
            speed_score,
            memory_score,
            weights_snapshot,
            calculated_at
        ) VALUES (
            v_run.id,
            ROUND(v_composite_score, 4),
            ROUND(v_accuracy_score,  4),
            ROUND(v_speed_score,     4),
            ROUND(v_memory_score,    4),
            v_weights_snapshot,
            NOW()
        )
        ON CONFLICT (run_id) DO UPDATE SET
            composite_score  = EXCLUDED.composite_score,
            accuracy_score   = EXCLUDED.accuracy_score,
            speed_score      = EXCLUDED.speed_score,
            memory_score     = EXCLUDED.memory_score,
            weights_snapshot = EXCLUDED.weights_snapshot,
            calculated_at    = EXCLUDED.calculated_at;

        v_rows_scored := v_rows_scored + 1;
    END LOOP;

    RETURN v_rows_scored;
END;
$$;


-- =============================================================================
-- PROCEDURE 3 - recalculate_leaderboard
-- Called by: PUT /experiments/{id}/weights
-- Purpose: Re-score all completed runs after metric weights change.
--          Simply calls calculate_experiment_scores with the same experiment.
--          Kept as a separate procedure to match API contract naming.
--
-- Parameters:
--   p_experiment_id uuid - experiment to recalculate
--
-- Returns: integer - number of runs rescored
-- =============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_leaderboard(
    p_experiment_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Delegate to calculate_experiment_scores
    -- This ensures scoring logic lives in one place
    RETURN public.calculate_experiment_scores(p_experiment_id);
END;
$$;


-- =============================================================================
-- PROCEDURE 4 - revive_run
-- Called by: POST /graveyard/{run_id}/revive
-- Purpose: Create a new run from a failed/graveyard run.
--          New run has parent_run_id pointing to the original.
--          Copies parameters from original run.
--          Sets status to pending so backend can start it.
--
-- Parameters:
--   p_run_id   uuid - the graveyard run to revive
--   p_user_id  uuid - the user performing the revival
--
-- Returns: uuid - the new run's id
-- =============================================================================

CREATE OR REPLACE FUNCTION public.revive_run(
    p_run_id    uuid,
    p_user_id   uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_original_run  RECORD;
    v_new_run_id    uuid;
    v_revival_count integer;
    v_new_name      text;
BEGIN
    -- Get original run details
    SELECT
        id,
        experiment_id,
        name,
        parameters,
        dna_hash
    INTO v_original_run
    FROM public.runs
    WHERE id = p_run_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Run % not found', p_run_id;
    END IF;

    -- Count how many times this run has been revived already
    SELECT COUNT(*)
    INTO v_revival_count
    FROM public.runs
    WHERE parent_run_id = p_run_id;

    -- Generate name for revived run
    v_new_name := v_original_run.name || ' (Revival ' || (v_revival_count + 1)::text || ')';

    -- Create the new revived run
    INSERT INTO public.runs (
        experiment_id,
        user_id,
        name,
        description,
        status,
        parent_run_id,
        parameters,
        dna_hash
    ) VALUES (
        v_original_run.experiment_id,
        p_user_id,
        v_new_name,
        'Revived from run: ' || p_run_id::text,
        'pending',
        p_run_id,
        v_original_run.parameters,
        v_original_run.dna_hash
    )
    RETURNING id INTO v_new_run_id;

    RETURN v_new_run_id;
END;
$$;


-- =============================================================================
-- PROCEDURE 5 - get_run_lineage
-- Called by: GET /runs/{id}/lineage
-- Purpose: Return the full ancestor chain of a run using a recursive CTE.
--          Starts from the root ancestor and walks down to the given run.
--          Person B nests the flat rows into a tree JSON before responding.
--
-- Parameters:
--   p_run_id uuid - any run in the lineage chain
--
-- Returns: table(
--   run_id        uuid,
--   parent_run_id uuid,
--   name          text,
--   status        text,
--   depth         integer  - 0 = root ancestor, increases downward
-- )
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_run_lineage(
    p_run_id uuid
)
RETURNS TABLE (
    run_id          uuid,
    parent_run_id   uuid,
    name            text,
    status          text,
    depth           integer
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    v_root_id uuid;
BEGIN
    -- First find the root ancestor by walking up the parent chain
    WITH RECURSIVE find_root AS (
        -- Start from the given run
        SELECT r.id, r.parent_run_id
        FROM public.runs r
        WHERE r.id = p_run_id

        UNION ALL

        -- Walk up to parent
        SELECT r.id, r.parent_run_id
        FROM public.runs r
        INNER JOIN find_root fr ON r.id = fr.parent_run_id
    )
    SELECT id INTO v_root_id
    FROM find_root
    WHERE parent_run_id IS NULL
    LIMIT 1;

    -- If no root found (orphan run), use the run itself as root
    IF v_root_id IS NULL THEN
        v_root_id := p_run_id;
    END IF;

    -- Now walk DOWN from root to get full tree with depth
    RETURN QUERY
    WITH RECURSIVE lineage AS (
        -- Base case: start from root
        SELECT
            r.id            AS run_id,
            r.parent_run_id AS parent_run_id,
            r.name          AS name,
            r.status        AS status,
            0               AS depth
        FROM public.runs r
        WHERE r.id = v_root_id

        UNION ALL

        -- Recursive case: find children
        SELECT
            r.id            AS run_id,
            r.parent_run_id AS parent_run_id,
            r.name          AS name,
            r.status        AS status,
            l.depth + 1     AS depth
        FROM public.runs r
        INNER JOIN lineage l ON r.parent_run_id = l.run_id
    )
    SELECT
        l.run_id,
        l.parent_run_id,
        l.name,
        l.status,
        l.depth
    FROM lineage l
    ORDER BY l.depth ASC, l.run_id ASC;
END;
$$;


-- =============================================================================
-- PROCEDURE 6 - compare_runs
-- Called by: GET /runs/compare?a={uuid}&b={uuid}
-- Purpose: Return side by side comparison of two runs.
--          One row per parameter key and per metric.
--          kind = 'param' for parameters, 'metric' for metrics.
--          Person B splits these into two arrays for the frontend.
--
-- Parameters:
--   p_run_a uuid - first run to compare
--   p_run_b uuid - second run to compare
--
-- Returns: table(
--   kind      text,    - 'param' or 'metric'
--   key       text,    - parameter name or metric name
--   value_a   jsonb,   - value from run A (null if not present)
--   value_b   jsonb,   - value from run B (null if not present)
--   differs   boolean  - true if values are different or one is null
-- )
-- =============================================================================

CREATE OR REPLACE FUNCTION public.compare_runs(
    p_run_a uuid,
    p_run_b uuid
)
RETURNS TABLE (
    kind      text,
    key       text,
    value_a   jsonb,
    value_b   jsonb,
    differs   boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    v_params_a  jsonb;
    v_params_b  jsonb;
BEGIN
    -- Get parameters for both runs
    SELECT parameters INTO v_params_a FROM public.runs WHERE id = p_run_a;
    SELECT parameters INTO v_params_b FROM public.runs WHERE id = p_run_b;

    -- Compare parameters
    -- Get all unique keys from both runs
    RETURN QUERY
    WITH param_keys AS (
        SELECT DISTINCT key_col AS param_key
        FROM (
            SELECT jsonb_object_keys(COALESCE(v_params_a, '{}'::jsonb)) AS key_col
            UNION
            SELECT jsonb_object_keys(COALESCE(v_params_b, '{}'::jsonb)) AS key_col
        ) AS all_keys
    )
    SELECT
        'param'::text                           AS kind,
        pk.param_key                            AS key,
        v_params_a -> pk.param_key              AS value_a,
        v_params_b -> pk.param_key              AS value_b,
        (v_params_a -> pk.param_key)
            IS DISTINCT FROM
        (v_params_b -> pk.param_key)            AS differs
    FROM param_keys pk
    ORDER BY pk.param_key;

    -- Compare metrics (latest value per metric_name for each run)
    RETURN QUERY
    WITH
    latest_a AS (
        SELECT DISTINCT ON (metric_name)
            metric_name,
            metric_value
        FROM public.metrics
        WHERE run_id = p_run_a
        ORDER BY metric_name, epoch DESC
    ),
    latest_b AS (
        SELECT DISTINCT ON (metric_name)
            metric_name,
            metric_value
        FROM public.metrics
        WHERE run_id = p_run_b
        ORDER BY metric_name, epoch DESC
    ),
    all_metric_names AS (
        SELECT metric_name FROM latest_a
        UNION
        SELECT metric_name FROM latest_b
    )
    SELECT
        'metric'::text                          AS kind,
        amn.metric_name                         AS key,
        to_jsonb(la.metric_value)               AS value_a,
        to_jsonb(lb.metric_value)               AS value_b,
        la.metric_value IS DISTINCT FROM
        lb.metric_value                         AS differs
    FROM all_metric_names amn
    LEFT JOIN latest_a la ON la.metric_name = amn.metric_name
    LEFT JOIN latest_b lb ON lb.metric_name = amn.metric_name
    ORDER BY amn.metric_name;
END;
$$;


-- =============================================================================
-- SUMMARY
-- =============================================================================
--
-- Procedure 1: check_parameter_dna(p_experiment_id, p_parameters)
--   Called by POST /runs/check-dna
--   Hashes parameters using SHA256, checks for duplicate in experiment
--   Returns: dna_hash, duplicate bool, original run details if found
--
-- Procedure 2: calculate_experiment_scores(p_experiment_id)
--   Called by PATCH /runs/{id}/complete and trg_score_trigger
--   Scores ALL completed runs in experiment (normalised across runs)
--   Returns: integer (rows scored)
--
-- Procedure 3: recalculate_leaderboard(p_experiment_id)
--   Called by PUT /experiments/{id}/weights
--   Delegates to calculate_experiment_scores
--   Returns: integer (rows rescored)
--
-- Procedure 4: revive_run(p_run_id, p_user_id)
--   Called by POST /graveyard/{run_id}/revive
--   Creates new run with parent_run_id linking to original
--   Returns: uuid (new run id)
--
-- Procedure 5: get_run_lineage(p_run_id)
--   Called by GET /runs/{id}/lineage
--   Recursive CTE walks up to root then down to build full tree
--   Returns: table(run_id, parent_run_id, name, status, depth)
--
-- Procedure 6: compare_runs(p_run_a, p_run_b)
--   Called by GET /runs/compare
--   Returns one row per parameter and metric with differs flag
--   Returns: table(kind, key, value_a, value_b, differs)
-- =============================================================================