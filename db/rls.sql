-- =============================================================================
-- What this file does:
--   1. Enables Row Level Security on all 11 tables
--   2. Writes policies for researcher role (sees own data only)
--   3. Writes policies for admin role (sees everything)
--
-- How auth.uid() works:
--   Supabase extracts the user's UUID from their JWT token automatically.
--   auth.uid() returns that UUID in every query.
--   We compare it against user_id columns to filter rows.
--
-- How role check works:
--   We read the role column from public.users for the current user.
--   Admin = bypasses all restrictions.
--   Researcher = sees only their own data.
-- =============================================================================


-- =============================================================================
-- HELPER FUNCTION
-- Returns the role of the currently logged in user.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
    SELECT role
    FROM public.users
    WHERE id = auth.uid()
$$;


-- =============================================================================
-- 1. USERS TABLE
-- =============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users: researcher sees own row"
ON public.users FOR SELECT
USING (id = auth.uid());

CREATE POLICY "users: researcher updates own row"
ON public.users FOR UPDATE
USING (id = auth.uid());

CREATE POLICY "users: admin sees all"
ON public.users FOR ALL
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "users: researcher inserts own row"
ON public.users
FOR INSERT
WITH CHECK (id = auth.uid());


-- =============================================================================
-- 2. PROJECTS TABLE
-- =============================================================================

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projects: researcher sees own"
ON public.projects FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "projects: researcher inserts own"
ON public.projects FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "projects: researcher updates own"
ON public.projects FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "projects: researcher deletes own"
ON public.projects FOR DELETE
USING (user_id = auth.uid());

CREATE POLICY "projects: admin all"
ON public.projects FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 3. EXPERIMENTS TABLE
-- =============================================================================

ALTER TABLE public.experiments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "experiments: researcher sees own"
ON public.experiments FOR SELECT
USING (
    project_id IN (
        SELECT id FROM public.projects WHERE user_id = auth.uid()
    )
);

CREATE POLICY "experiments: researcher inserts own"
ON public.experiments FOR INSERT
WITH CHECK (
    project_id IN (
        SELECT id FROM public.projects WHERE user_id = auth.uid()
    )
);

CREATE POLICY "experiments: researcher updates own"
ON public.experiments FOR UPDATE
USING (
    project_id IN (
        SELECT id FROM public.projects WHERE user_id = auth.uid()
    )
);

CREATE POLICY "experiments: researcher deletes own"
ON public.experiments FOR DELETE
USING (
    project_id IN (
        SELECT id FROM public.projects WHERE user_id = auth.uid()
    )
);

CREATE POLICY "experiments: admin all"
ON public.experiments FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 4. RUNS TABLE
-- =============================================================================

ALTER TABLE public.runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "runs: researcher sees own"
ON public.runs FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "runs: researcher inserts own"
ON public.runs FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "runs: researcher updates own"
ON public.runs FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "runs: researcher deletes own"
ON public.runs FOR DELETE
USING (user_id = auth.uid());

CREATE POLICY "runs: admin all"
ON public.runs FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 5. METRICS TABLE
-- =============================================================================

ALTER TABLE public.metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "metrics: researcher sees own"
ON public.metrics FOR SELECT
USING (
    run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "metrics: researcher inserts own"
ON public.metrics FOR INSERT
WITH CHECK (
    run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "metrics: admin all"
ON public.metrics FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 6. ALERTS TABLE
-- =============================================================================

ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "alerts: researcher sees own"
ON public.alerts FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "alerts: researcher dismisses own"
ON public.alerts FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "alerts: system inserts"
ON public.alerts FOR INSERT
WITH CHECK (true);

CREATE POLICY "alerts: admin all"
ON public.alerts FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 7. ANNOTATIONS TABLE
-- Special case: researcher sees ALL annotations on their own runs
--               but can only delete their own comments
-- =============================================================================

ALTER TABLE public.annotations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "annotations: researcher sees on own runs"
ON public.annotations FOR SELECT
USING (
    run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "annotations: researcher inserts"
ON public.annotations FOR INSERT
WITH CHECK (
    user_id = auth.uid()
    AND run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "annotations: researcher deletes own"
ON public.annotations FOR DELETE
USING (user_id = auth.uid());

CREATE POLICY "annotations: admin all"
ON public.annotations FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 8. GRAVEYARD TABLE
-- =============================================================================

ALTER TABLE public.graveyard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "graveyard: researcher sees own"
ON public.graveyard FOR SELECT
USING (
    run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "graveyard: researcher updates own"
ON public.graveyard FOR UPDATE
USING (
    run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "graveyard: system inserts"
ON public.graveyard FOR INSERT
WITH CHECK (true);

CREATE POLICY "graveyard: admin all"
ON public.graveyard FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 9. SCORES TABLE
-- Populated automatically by scoring trigger
-- Split into separate INSERT and UPDATE policies to avoid syntax error
-- =============================================================================

ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "scores: researcher sees own"
ON public.scores FOR SELECT
USING (
    run_id IN (
        SELECT id FROM public.runs WHERE user_id = auth.uid()
    )
);

CREATE POLICY "scores: system inserts"
ON public.scores FOR INSERT
WITH CHECK (true);

CREATE POLICY "scores: system updates"
ON public.scores FOR UPDATE
USING (true);

CREATE POLICY "scores: admin all"
ON public.scores FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 10. METRIC WEIGHTS TABLE
-- =============================================================================

ALTER TABLE public.metric_weights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "metric_weights: researcher sees own"
ON public.metric_weights FOR SELECT
USING (
    experiment_id IN (
        SELECT e.id FROM public.experiments e
        JOIN public.projects p ON e.project_id = p.id
        WHERE p.user_id = auth.uid()
    )
);

CREATE POLICY "metric_weights: researcher inserts own"
ON public.metric_weights FOR INSERT
WITH CHECK (
    experiment_id IN (
        SELECT e.id FROM public.experiments e
        JOIN public.projects p ON e.project_id = p.id
        WHERE p.user_id = auth.uid()
    )
);

CREATE POLICY "metric_weights: researcher updates own"
ON public.metric_weights FOR UPDATE
USING (
    experiment_id IN (
        SELECT e.id FROM public.experiments e
        JOIN public.projects p ON e.project_id = p.id
        WHERE p.user_id = auth.uid()
    )
);

CREATE POLICY "metric_weights: admin all"
ON public.metric_weights FOR ALL
USING (public.get_current_user_role() = 'admin');


-- =============================================================================
-- 11. NL QUERY CACHE TABLE
-- Special case: no user_id column
-- Global - all authenticated users can read and insert
-- =============================================================================

ALTER TABLE public.nl_query_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nl_query_cache: authenticated can select"
ON public.nl_query_cache FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "nl_query_cache: authenticated can insert"
ON public.nl_query_cache FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);


-- =============================================================================
-- VERIFY RLS IS ENABLED
-- Run this after applying rls.sql to confirm all tables have RLS on
-- =============================================================================
--
-- SELECT tablename, rowsecurity
-- FROM pg_tables
-- WHERE schemaname = 'public'
-- ORDER BY tablename;
--
-- Every table should show rowsecurity = true
--
-- =============================================================================


-- =============================================================================
-- SUMMARY
-- =============================================================================
--
-- Helper function : get_current_user_role() - reads role from public.users
--
-- Table              RLS    Researcher Policy          Admin
-- users              ON     own row only               all rows
-- projects           ON     own projects only          all
-- experiments        ON     under own projects         all
-- runs               ON     own runs only              all
-- metrics            ON     metrics of own runs        all
-- alerts             ON     own alerts, can dismiss    all
-- annotations        ON     all on own runs, del own   all
-- graveyard          ON     own run entries            all
-- scores             ON     scores of own runs         all
-- metric_weights     ON     own experiment weights     all
-- nl_query_cache     ON     all authenticated users    same
