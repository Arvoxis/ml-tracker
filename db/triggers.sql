-- =============================================================================
-- What this file does:
--   Contains 5 triggers that run automatically inside Postgres.
--   No application code needed - the database handles all of this.
--
-- Trigger 1 - DNA Check          BEFORE INSERT on runs
-- Trigger 2 - Alert Engine       AFTER INSERT on metrics
-- Trigger 3 - Auto Archive       AFTER UPDATE on runs (status = failed)
-- Trigger 4 - Rogue Run Detector AFTER UPDATE on runs (status = completed)
-- Trigger 5 - Score Trigger      AFTER UPDATE on runs (status = completed)
--
-- How triggers work in Postgres:
--   Step 1 - Write a trigger FUNCTION that contains the logic
--   Step 2 - Attach the function to a table using CREATE TRIGGER
--   The function must return NEW (for row-level triggers)
-- =============================================================================


-- =============================================================================
-- TRIGGER 1 - DNA CHECK
-- Fires: BEFORE INSERT on public.runs
-- Purpose: Check if the incoming dna_hash already exists in the same
--          experiment. If duplicate found, insert a warning alert.
--          Does NOT block the run - just warns the user.
--
-- Note: Backend (Person B) computes the SHA256 hash from parameters
--       and sends it as dna_hash in the INSERT. This trigger just checks.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_dna_check()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_existing_run_id   UUID;
    v_experiment_id     UUID;
    v_user_id           UUID;
BEGIN
    -- Only check if dna_hash is provided
    IF NEW.dna_hash IS NULL THEN
        RETURN NEW;
    END IF;

    v_experiment_id := NEW.experiment_id;
    v_user_id       := NEW.user_id;

    -- Look for a previous run in the same experiment with the same hash
    SELECT id INTO v_existing_run_id
    FROM public.runs
    WHERE experiment_id = v_experiment_id
      AND dna_hash      = NEW.dna_hash
      AND status        NOT IN ('failed', 'archived')
    LIMIT 1;

    -- If duplicate found, insert a warning alert
    IF v_existing_run_id IS NOT NULL THEN
        INSERT INTO public.alerts (
            run_id,
            experiment_id,
            user_id,
            alert_type,
            message
        ) VALUES (
            NEW.id,
            v_experiment_id,
            v_user_id,
            'duplicate_dna',
            'Duplicate configuration detected. Run ' ||
            v_existing_run_id::TEXT ||
            ' used the same parameters and is still active.'
        );
    END IF;

    -- Always allow the insert to proceed
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_dna_check
    BEFORE INSERT ON public.runs
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_dna_check();


-- =============================================================================
-- TRIGGER 2 - ALERT ENGINE
-- Fires: AFTER INSERT on public.metrics
-- Purpose: After every metric is logged, check 3 conditions and
--          insert alerts if any are triggered.
--
-- Condition 1 - Accuracy Regression:
--   Current accuracy is lower than the user's personal best
--   accuracy across all their completed runs in this experiment.
--
-- Condition 2 - Duration Anomaly:
--   Current run has been running for more than 3x the average
--   duration of completed runs in this experiment.
--
-- Condition 3 - Accuracy Drop Within Run:
--   Current epoch accuracy dropped more than 10% compared to
--   the previous epoch in the same run.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_alert_engine()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_run               RECORD;
    v_experiment_id     UUID;
    v_user_id           UUID;
    v_personal_best     NUMERIC;
    v_avg_duration      NUMERIC;
    v_current_duration  NUMERIC;
    v_prev_accuracy     NUMERIC;
    v_alert_exists      BOOLEAN;
BEGIN
    -- Only fire alert logic for accuracy metric
    IF NEW.metric_name != 'accuracy' THEN
        RETURN NEW;
    END IF;

    -- Get run details
    SELECT r.experiment_id, r.user_id, r.started_at
    INTO v_run
    FROM public.runs r
    WHERE r.id = NEW.run_id;

    v_experiment_id := v_run.experiment_id;
    v_user_id       := v_run.user_id;

    -- -------------------------------------------------------------------------
    -- Condition 1: Accuracy Regression
    -- Check if current accuracy is below personal best in this experiment
    -- -------------------------------------------------------------------------
    SELECT MAX(m.metric_value)
    INTO v_personal_best
    FROM public.metrics m
    JOIN public.runs r ON m.run_id = r.id
    WHERE r.experiment_id = v_experiment_id
      AND r.user_id       = v_user_id
      AND r.status        = 'completed'
      AND m.metric_name   = 'accuracy';

    IF v_personal_best IS NOT NULL AND NEW.metric_value < v_personal_best THEN
        -- Check if this alert already exists for this run to avoid duplicates
        SELECT EXISTS (
            SELECT 1 FROM public.alerts
            WHERE run_id     = NEW.run_id
              AND alert_type = 'accuracy_regression'
        ) INTO v_alert_exists;

        IF NOT v_alert_exists THEN
            INSERT INTO public.alerts (
                run_id, experiment_id, user_id, alert_type, message
            ) VALUES (
                NEW.run_id,
                v_experiment_id,
                v_user_id,
                'accuracy_regression',
                'Accuracy regression detected. Current accuracy ' ||
                ROUND(NEW.metric_value * 100, 2)::TEXT || '% is below ' ||
                'your personal best of ' ||
                ROUND(v_personal_best * 100, 2)::TEXT || '%.'
            );
        END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- Condition 2: Duration Anomaly
    -- Check if this run is taking 3x longer than the experiment average
    -- -------------------------------------------------------------------------
    SELECT AVG(duration_seconds)
    INTO v_avg_duration
    FROM public.runs
    WHERE experiment_id = v_experiment_id
      AND status        = 'completed'
      AND duration_seconds IS NOT NULL;

    IF v_avg_duration IS NOT NULL AND v_avg_duration > 0 THEN
        v_current_duration := EXTRACT(EPOCH FROM (NOW() - v_run.started_at));

        IF v_current_duration > (v_avg_duration * 3) THEN
            SELECT EXISTS (
                SELECT 1 FROM public.alerts
                WHERE run_id     = NEW.run_id
                  AND alert_type = 'duration_anomaly'
            ) INTO v_alert_exists;

            IF NOT v_alert_exists THEN
                INSERT INTO public.alerts (
                    run_id, experiment_id, user_id, alert_type, message
                ) VALUES (
                    NEW.run_id,
                    v_experiment_id,
                    v_user_id,
                    'duration_anomaly',
                    'Duration anomaly detected. This run has been running for ' ||
                    ROUND(v_current_duration / 60, 1)::TEXT || ' minutes, ' ||
                    'which is more than 3x the experiment average of ' ||
                    ROUND(v_avg_duration / 60, 1)::TEXT || ' minutes.'
                );
            END IF;
        END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- Condition 3: Accuracy Drop Within Run
    -- Check if accuracy dropped more than 10% from previous epoch
    -- -------------------------------------------------------------------------
    SELECT metric_value
    INTO v_prev_accuracy
    FROM public.metrics
    WHERE run_id      = NEW.run_id
      AND metric_name = 'accuracy'
      AND epoch       = NEW.epoch - 1;

    IF v_prev_accuracy IS NOT NULL THEN
        IF (v_prev_accuracy - NEW.metric_value) > 0.10 THEN
            INSERT INTO public.alerts (
                run_id, experiment_id, user_id, alert_type, message
            ) VALUES (
                NEW.run_id,
                v_experiment_id,
                v_user_id,
                'accuracy_regression',
                'Sharp accuracy drop detected at epoch ' || NEW.epoch::TEXT ||
                '. Dropped from ' || ROUND(v_prev_accuracy * 100, 2)::TEXT ||
                '% to ' || ROUND(NEW.metric_value * 100, 2)::TEXT || '%.'
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_alert_engine
    AFTER INSERT ON public.metrics
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_alert_engine();


-- =============================================================================
-- TRIGGER 3 - AUTO ARCHIVE
-- Fires: AFTER UPDATE on public.runs when status changes to 'failed'
-- Purpose: Automatically move failed runs to the graveyard table.
--          User can update failure_reason later from the UI.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_auto_archive()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Only fire when status changes TO failed
    IF OLD.status != 'failed' AND NEW.status = 'failed' THEN

        -- Insert into graveyard if not already there
        INSERT INTO public.graveyard (run_id, failure_reason)
        VALUES (NEW.id, 'Unknown failure')
        ON CONFLICT (run_id) DO NOTHING;

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_archive
    AFTER UPDATE ON public.runs
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_auto_archive();


-- =============================================================================
-- TRIGGER 4 - ROGUE RUN DETECTOR
-- Fires: AFTER UPDATE on public.runs when status changes to 'completed'
-- Purpose: Check if this run's final accuracy is a statistical outlier.
--          Uses STDDEV window function over all completed runs in the
--          experiment. Flags run if accuracy is 3+ standard deviations
--          from the experiment mean.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_rogue_run_detector()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_final_accuracy    NUMERIC;
    v_mean_accuracy     NUMERIC;
    v_stddev_accuracy   NUMERIC;
    v_z_score           NUMERIC;
BEGIN
    -- Only fire when status changes TO completed
    IF OLD.status != 'completed' AND NEW.status = 'completed' THEN

        -- Get final accuracy for this run (last epoch)
        SELECT metric_value
        INTO v_final_accuracy
        FROM public.metrics
        WHERE run_id      = NEW.id
          AND metric_name = 'accuracy'
        ORDER BY epoch DESC
        LIMIT 1;

        -- Cannot detect rogue if no accuracy logged
        IF v_final_accuracy IS NULL THEN
            RETURN NEW;
        END IF;

        -- Get mean and stddev of accuracy across all completed runs
        -- in the same experiment (excluding this run for fair comparison)
        SELECT
            AVG(final_acc),
            STDDEV(final_acc)
        INTO v_mean_accuracy, v_stddev_accuracy
        FROM (
            SELECT
                m.metric_value AS final_acc
            FROM public.metrics m
            JOIN public.runs r ON m.run_id = r.id
            WHERE r.experiment_id = NEW.experiment_id
              AND r.status        = 'completed'
              AND r.id            != NEW.id
              AND m.metric_name   = 'accuracy'
              AND m.epoch = (
                  SELECT MAX(epoch)
                  FROM public.metrics
                  WHERE run_id      = r.id
                    AND metric_name = 'accuracy'
              )
        ) AS final_accuracies;

        -- Need at least some data and non-zero stddev to detect outliers
        IF v_mean_accuracy IS NULL
           OR v_stddev_accuracy IS NULL
           OR v_stddev_accuracy = 0 THEN
            RETURN NEW;
        END IF;

        -- Calculate z-score: how many standard deviations from the mean
        v_z_score := ABS(v_final_accuracy - v_mean_accuracy) / v_stddev_accuracy;

        -- Flag as rogue if 3+ standard deviations away
        IF v_z_score >= 3 THEN
            INSERT INTO public.alerts (
                run_id,
                experiment_id,
                user_id,
                alert_type,
                message
            ) VALUES (
                NEW.id,
                NEW.experiment_id,
                NEW.user_id,
                'rogue_run',
                'Rogue run detected. Final accuracy of ' ||
                ROUND(v_final_accuracy * 100, 2)::TEXT ||
                '% is ' || ROUND(v_z_score, 2)::TEXT ||
                ' standard deviations from the experiment mean of ' ||
                ROUND(v_mean_accuracy * 100, 2)::TEXT || '%. ' ||
                CASE
                    WHEN v_final_accuracy > v_mean_accuracy
                    THEN 'This run performed surprisingly well.'
                    ELSE 'This run performed surprisingly poorly.'
                END
            );
        END IF;

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rogue_run_detector
    AFTER UPDATE ON public.runs
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_rogue_run_detector();


-- =============================================================================
-- TRIGGER 5 - SCORE TRIGGER
-- Fires: AFTER UPDATE on public.runs when status changes to 'completed'
-- Purpose: Automatically call the calculate_experiment_scores procedure
--          so the leaderboard updates without any manual API call.
--
-- NOTE: This trigger calls calculate_experiment_scores() which is defined
--       in procedures.sql. Run procedures.sql before enabling this trigger
--       in production, or comment out the function call below until
--       procedures.sql is deployed.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_score_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Only fire when status changes TO completed
    IF OLD.status != 'completed' AND NEW.status = 'completed' THEN

        -- Call the scoring stored procedure
        -- This procedure is defined in procedures.sql
        PERFORM public.calculate_experiment_scores(NEW.experiment_id);

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_score_trigger
    AFTER UPDATE ON public.runs
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_score_trigger();


-- =============================================================================
-- SUMMARY
-- =============================================================================
--
-- Trigger 1 - trg_dna_check
--   BEFORE INSERT on runs
--   Checks if dna_hash already exists in experiment
--   Inserts duplicate_dna alert if found
--   Always allows insert to proceed
--
-- Trigger 2 - trg_alert_engine
--   AFTER INSERT on metrics
--   Checks 3 conditions on every accuracy metric logged:
--     1. accuracy_regression - below personal best
--     2. duration_anomaly    - run taking 3x longer than average
--     3. accuracy drop       - dropped 10%+ from previous epoch
--
-- Trigger 3 - trg_auto_archive
--   AFTER UPDATE on runs when status = failed
--   Inserts run into graveyard automatically
--   Uses ON CONFLICT DO NOTHING to prevent duplicates
--
-- Trigger 4 - trg_rogue_run_detector
--   AFTER UPDATE on runs when status = completed
--   Computes z-score of final accuracy vs experiment mean
--   Inserts rogue_run alert if z-score >= 3
--   Skips if fewer than 2 completed runs exist (no stddev possible)
--
-- Trigger 5 - trg_score_trigger
--   AFTER UPDATE on runs when status = completed
--   Calls calculate_experiment_scores() from procedures.sql
--   Deploy procedures.sql first before this trigger fires in production

-- =============================================================================