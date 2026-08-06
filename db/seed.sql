-- =============================================================================
-- What this inserts:
--   Uses real existing user UUIDs — no new auth users created
--   2 projects, 4 experiments, 15 runs, 80 metrics rows
--   Graveyard entries, family tree chain, rogue run, alerts, annotations
--
-- Real user UUIDs used:
--   Suyash (admin)    → 8237c692-716c-48a0-840a-c2172f1107e5
--   Yashashwi (admin) → c1c935f0-776f-4771-bb01-deee575bff01
--   manaswi (researcher) → c6ee7eca-2e25-4bb3-bc04-079fb6b47ae8
-- =============================================================================
 
 
-- =============================================================================
-- VARIABLES — real user UUIDs
-- =============================================================================
 
DO $$
DECLARE
    -- Users (real UUIDs from auth)
    u_suyash    UUID := '8237c692-716c-48a0-840a-c2172f1107e5';
    u_yashashwi UUID := 'c1c935f0-776f-4771-bb01-deee575bff01';
    u_manaswi   UUID := 'c6ee7eca-2e25-4bb3-bc04-079fb6b47ae8';
 
    -- Projects
    p_spam      UUID := gen_random_uuid();
    p_house     UUID := gen_random_uuid();
 
    -- Experiments
    e_lr_sweep  UUID := gen_random_uuid();
    e_arch      UUID := gen_random_uuid();
    e_feature   UUID := gen_random_uuid();
    e_model_sel UUID := gen_random_uuid();
 
    -- Runs for Learning Rate Sweep (8 completed + 1 rogue + 1 running)
    r1  UUID := gen_random_uuid();  -- completed - best run
    r2  UUID := gen_random_uuid();  -- completed
    r3  UUID := gen_random_uuid();  -- completed
    r4  UUID := gen_random_uuid();  -- completed
    r5  UUID := gen_random_uuid();  -- completed - worst run (for comparison)
    r6  UUID := gen_random_uuid();  -- rogue run (accuracy = 0.41)
    r7  UUID := gen_random_uuid();  -- running (active)
    r8  UUID := gen_random_uuid();  -- failed → graveyard (original - gen 1)
    r9  UUID := gen_random_uuid();  -- revived from r8 (gen 2) → also failed
    r10 UUID := gen_random_uuid();  -- revived from r9 (gen 3) → completed
 
    -- Runs for Architecture Comparison
    r11 UUID := gen_random_uuid();  -- completed
    r12 UUID := gen_random_uuid();  -- completed
    r13 UUID := gen_random_uuid();  -- failed → graveyard
 
    -- Runs for Feature Engineering
    r14 UUID := gen_random_uuid();  -- completed
    r15 UUID := gen_random_uuid();  -- failed → graveyard
 
BEGIN
 
-- =============================================================================
-- PROJECTS
-- =============================================================================
 
INSERT INTO public.projects (id, user_id, name, description, domain, created_at, updated_at)
VALUES
    (p_spam,  u_suyash, 'Spam Email Classifier',   'Binary classification to detect spam emails using ML', 'NLP',            NOW() - INTERVAL '20 days', NOW() - INTERVAL '1 day'),
    (p_house, u_suyash, 'House Price Predictor',   'Regression model to predict house prices from features', 'Tabular Data', NOW() - INTERVAL '15 days', NOW() - INTERVAL '2 days');
 
 
-- =============================================================================
-- EXPERIMENTS
-- =============================================================================
 
INSERT INTO public.experiments (id, project_id, name, description, goal_metric, created_at, updated_at)
VALUES
    (e_lr_sweep,  p_spam,  'Learning Rate Sweep',       'Testing different learning rates to find optimal value',       'accuracy', NOW() - INTERVAL '18 days', NOW() - INTERVAL '1 day'),
    (e_arch,      p_spam,  'Architecture Comparison',   'Comparing LSTM vs GRU vs Transformer for spam detection',     'f1_score', NOW() - INTERVAL '12 days', NOW() - INTERVAL '2 days'),
    (e_feature,   p_house, 'Feature Engineering Study', 'Testing different feature sets and encoding strategies',       'accuracy', NOW() - INTERVAL '14 days', NOW() - INTERVAL '1 day'),
    (e_model_sel, p_house, 'Model Selection',           'Comparing XGBoost vs Random Forest vs Neural Net performance', 'accuracy', NOW() - INTERVAL '10 days', NOW() - INTERVAL '2 days');
 
 
-- =============================================================================
-- METRIC WEIGHTS
-- =============================================================================
 
INSERT INTO public.metric_weights (experiment_id, accuracy_weight, speed_weight, memory_weight, updated_at)
VALUES
    (e_lr_sweep,  0.600, 0.250, 0.150, NOW() - INTERVAL '18 days'),
    (e_arch,      0.600, 0.250, 0.150, NOW() - INTERVAL '12 days'),
    (e_feature,   0.600, 0.250, 0.150, NOW() - INTERVAL '14 days'),
    (e_model_sel, 0.600, 0.250, 0.150, NOW() - INTERVAL '10 days');
 
 
-- =============================================================================
-- RUNS — Learning Rate Sweep
-- =============================================================================
 
-- Run 1: Best run (high accuracy, fast, low memory)
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r1, e_lr_sweep, u_suyash, 'LR=0.001 Adam 50ep', 'Low learning rate with Adam optimizer',
    'completed',
    '{"learning_rate": 0.001, "batch_size": 32, "epochs": 50, "optimizer": "adam", "dropout": 0.2}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 50, "batch_size": 32, "optimizer": "adam", "learning_rate": 0.001}'::text, 'sha256'), 'hex'),
    512.5, NOW() - INTERVAL '17 days', NOW() - INTERVAL '17 days' + INTERVAL '45 minutes',
    2700, NOW() - INTERVAL '17 days', NOW() - INTERVAL '17 days');
 
-- Run 2: Good run
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r2, e_lr_sweep, u_suyash, 'LR=0.005 Adam 50ep', 'Slightly higher learning rate',
    'completed',
    '{"learning_rate": 0.005, "batch_size": 32, "epochs": 50, "optimizer": "adam", "dropout": 0.2}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 50, "batch_size": 32, "optimizer": "adam", "learning_rate": 0.005}'::text, 'sha256'), 'hex'),
    498.0, NOW() - INTERVAL '16 days', NOW() - INTERVAL '16 days' + INTERVAL '42 minutes',
    2520, NOW() - INTERVAL '16 days', NOW() - INTERVAL '16 days');
 
-- Run 3: Average run
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r3, e_lr_sweep, u_manaswi, 'LR=0.01 SGD 50ep', 'SGD optimizer test',
    'completed',
    '{"learning_rate": 0.01, "batch_size": 64, "epochs": 50, "optimizer": "sgd", "dropout": 0.3}'::jsonb,
    encode(digest('{"dropout": 0.3, "epochs": 50, "batch_size": 64, "optimizer": "sgd", "learning_rate": 0.01}'::text, 'sha256'), 'hex'),
    623.0, NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days' + INTERVAL '38 minutes',
    2280, NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days');
 
-- Run 4: Good run with different batch size
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r4, e_lr_sweep, u_suyash, 'LR=0.001 Adam BS=64', 'Larger batch size test',
    'completed',
    '{"learning_rate": 0.001, "batch_size": 64, "epochs": 50, "optimizer": "adam", "dropout": 0.2}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 50, "batch_size": 64, "optimizer": "adam", "learning_rate": 0.001}'::text, 'sha256'), 'hex'),
    534.0, NOW() - INTERVAL '14 days', NOW() - INTERVAL '14 days' + INTERVAL '35 minutes',
    2100, NOW() - INTERVAL '14 days', NOW() - INTERVAL '14 days');
 
-- Run 5: Worst completed run (for comparison demo)
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r5, e_lr_sweep, u_manaswi, 'LR=0.1 SGD 50ep', 'High learning rate — unstable',
    'completed',
    '{"learning_rate": 0.1, "batch_size": 128, "epochs": 50, "optimizer": "sgd", "dropout": 0.5}'::jsonb,
    encode(digest('{"dropout": 0.5, "epochs": 50, "batch_size": 128, "optimizer": "sgd", "learning_rate": 0.1}'::text, 'sha256'), 'hex'),
    789.0, NOW() - INTERVAL '13 days', NOW() - INTERVAL '13 days' + INTERVAL '52 minutes',
    3120, NOW() - INTERVAL '13 days', NOW() - INTERVAL '13 days');
 
-- Run 6: ROGUE RUN (accuracy far below mean — will trigger rogue detector)
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r6, e_lr_sweep, u_suyash, 'LR=0.5 Adam 50ep', 'Very high LR — training collapsed',
    'completed',
    '{"learning_rate": 0.5, "batch_size": 32, "epochs": 50, "optimizer": "adam", "dropout": 0.1}'::jsonb,
    encode(digest('{"dropout": 0.1, "epochs": 50, "batch_size": 32, "optimizer": "adam", "learning_rate": 0.5}'::text, 'sha256'), 'hex'),
    445.0, NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days' + INTERVAL '41 minutes',
    2460, NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days');
 
-- Run 7: Currently RUNNING (active run on dashboard)
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, started_at, created_at, updated_at)
VALUES (r7, e_lr_sweep, u_suyash, 'LR=0.003 AdamW 100ep', 'AdamW with weight decay experiment',
    'running',
    '{"learning_rate": 0.003, "batch_size": 32, "epochs": 100, "optimizer": "adamw", "dropout": 0.2, "weight_decay": 0.01}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 100, "batch_size": 32, "optimizer": "adamw", "learning_rate": 0.003, "weight_decay": 0.01}'::text, 'sha256'), 'hex'),
    NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours');
 
-- Run 8: FAILED → goes to graveyard (generation 1 of family tree)
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r8, e_lr_sweep, u_suyash, 'LR=0.01 Adam 200ep', 'Long training run — ran out of memory',
    'failed',
    '{"learning_rate": 0.01, "batch_size": 256, "epochs": 200, "optimizer": "adam", "dropout": 0.2}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 200, "batch_size": 256, "optimizer": "adam", "learning_rate": 0.01}'::text, 'sha256'), 'hex'),
    2048.0, NOW() - INTERVAL '11 days', NOW() - INTERVAL '11 days' + INTERVAL '12 minutes',
    720, NOW() - INTERVAL '11 days', NOW() - INTERVAL '11 days');
 
-- Run 9: REVIVED from r8 (generation 2) → also failed
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parent_run_id, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r9, e_lr_sweep, u_suyash, 'LR=0.01 Adam 200ep (Revival 1)', 'Revived with smaller batch size',
    'failed', r8,
    '{"learning_rate": 0.01, "batch_size": 128, "epochs": 200, "optimizer": "adam", "dropout": 0.2}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 200, "batch_size": 128, "optimizer": "adam", "learning_rate": 0.01}'::text, 'sha256'), 'hex'),
    1124.0, NOW() - INTERVAL '9 days', NOW() - INTERVAL '9 days' + INTERVAL '18 minutes',
    1080, NOW() - INTERVAL '9 days', NOW() - INTERVAL '9 days');
 
-- Run 10: REVIVED from r9 (generation 3) → completed successfully
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parent_run_id, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES (r10, e_lr_sweep, u_suyash, 'LR=0.01 Adam 200ep (Revival 2)', 'Revived with gradient clipping',
    'completed', r9,
    '{"learning_rate": 0.01, "batch_size": 64, "epochs": 200, "optimizer": "adam", "dropout": 0.2, "gradient_clip": 1.0}'::jsonb,
    encode(digest('{"dropout": 0.2, "epochs": 200, "batch_size": 64, "optimizer": "adam", "gradient_clip": 1.0, "learning_rate": 0.01}'::text, 'sha256'), 'hex'),
    678.0, NOW() - INTERVAL '7 days', NOW() - INTERVAL '7 days' + INTERVAL '55 minutes',
    3300, NOW() - INTERVAL '7 days', NOW() - INTERVAL '7 days');
 
 
-- =============================================================================
-- RUNS — Architecture Comparison
-- =============================================================================
 
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES
    (r11, e_arch, u_suyash, 'LSTM 2-layer 256 hidden', 'Baseline LSTM architecture',
     'completed',
     '{"model": "lstm", "layers": 2, "hidden_size": 256, "learning_rate": 0.001, "epochs": 30}'::jsonb,
     encode(digest('{"epochs": 30, "layers": 2, "model": "lstm", "hidden_size": 256, "learning_rate": 0.001}'::text, 'sha256'), 'hex'),
     892.0, NOW() - INTERVAL '11 days', NOW() - INTERVAL '11 days' + INTERVAL '65 minutes', 3900,
     NOW() - INTERVAL '11 days', NOW() - INTERVAL '11 days'),
 
    (r12, e_arch, u_manaswi, 'Transformer 4-head 128d', '4-head attention transformer',
     'completed',
     '{"model": "transformer", "heads": 4, "d_model": 128, "learning_rate": 0.0001, "epochs": 30}'::jsonb,
     encode(digest('{"heads": 4, "epochs": 30, "d_model": 128, "model": "transformer", "learning_rate": 0.0001}'::text, 'sha256'), 'hex'),
     1124.0, NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days' + INTERVAL '90 minutes', 5400,
     NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'),
 
    (r13, e_arch, u_suyash, 'GRU 3-layer 512 hidden', 'Deep GRU — too large, crashed',
     'failed',
     '{"model": "gru", "layers": 3, "hidden_size": 512, "learning_rate": 0.001, "epochs": 30}'::jsonb,
     encode(digest('{"epochs": 30, "layers": 3, "model": "gru", "hidden_size": 512, "learning_rate": 0.001}'::text, 'sha256'), 'hex'),
     3800.0, NOW() - INTERVAL '9 days', NOW() - INTERVAL '9 days' + INTERVAL '8 minutes', 480,
     NOW() - INTERVAL '9 days', NOW() - INTERVAL '9 days');
 
 
-- =============================================================================
-- RUNS — Feature Engineering Study
-- =============================================================================
 
INSERT INTO public.runs (id, experiment_id, user_id, name, description, status, parameters, dna_hash, memory_mb, started_at, ended_at, duration_seconds, created_at, updated_at)
VALUES
    (r14, e_feature, u_suyash, 'All features + PCA', 'Full feature set with PCA dimensionality reduction',
     'completed',
     '{"features": "all", "pca_components": 50, "scaler": "standard", "learning_rate": 0.01, "epochs": 40}'::jsonb,
     encode(digest('{"features": "all", "pca_components": 50, "scaler": "standard", "learning_rate": 0.01, "epochs": 40}'::text, 'sha256'), 'hex'),
     345.0, NOW() - INTERVAL '13 days', NOW() - INTERVAL '13 days' + INTERVAL '28 minutes', 1680,
     NOW() - INTERVAL '13 days', NOW() - INTERVAL '13 days'),
 
    (r15, e_feature, u_manaswi, 'Raw features no scaling', 'No preprocessing — expected to fail',
     'failed',
     '{"features": "raw", "pca_components": 0, "scaler": "none", "learning_rate": 0.01, "epochs": 40}'::jsonb,
     encode(digest('{"features": "raw", "pca_components": 0, "scaler": "none", "learning_rate": 0.01, "epochs": 40}'::text, 'sha256'), 'hex'),
     298.0, NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days' + INTERVAL '5 minutes', 300,
     NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days');
 
 
-- =============================================================================
-- METRICS — for all completed runs (10 epochs each, accuracy + loss)
-- =============================================================================
 
-- Run 1 metrics (best run — accuracy reaches 0.934)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r1, 1,  'accuracy', 0.621, NOW() - INTERVAL '17 days'),
    (r1, 2,  'accuracy', 0.698, NOW() - INTERVAL '17 days'),
    (r1, 3,  'accuracy', 0.742, NOW() - INTERVAL '17 days'),
    (r1, 4,  'accuracy', 0.789, NOW() - INTERVAL '17 days'),
    (r1, 5,  'accuracy', 0.821, NOW() - INTERVAL '17 days'),
    (r1, 6,  'accuracy', 0.856, NOW() - INTERVAL '17 days'),
    (r1, 7,  'accuracy', 0.884, NOW() - INTERVAL '17 days'),
    (r1, 8,  'accuracy', 0.901, NOW() - INTERVAL '17 days'),
    (r1, 9,  'accuracy', 0.919, NOW() - INTERVAL '17 days'),
    (r1, 10, 'accuracy', 0.934, NOW() - INTERVAL '17 days'),
    (r1, 1,  'loss', 0.891, NOW() - INTERVAL '17 days'),
    (r1, 2,  'loss', 0.742, NOW() - INTERVAL '17 days'),
    (r1, 3,  'loss', 0.634, NOW() - INTERVAL '17 days'),
    (r1, 4,  'loss', 0.523, NOW() - INTERVAL '17 days'),
    (r1, 5,  'loss', 0.445, NOW() - INTERVAL '17 days'),
    (r1, 6,  'loss', 0.378, NOW() - INTERVAL '17 days'),
    (r1, 7,  'loss', 0.312, NOW() - INTERVAL '17 days'),
    (r1, 8,  'loss', 0.267, NOW() - INTERVAL '17 days'),
    (r1, 9,  'loss', 0.231, NOW() - INTERVAL '17 days'),
    (r1, 10, 'loss', 0.198, NOW() - INTERVAL '17 days');
 
-- Run 2 metrics (accuracy reaches 0.912)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r2, 1,  'accuracy', 0.598, NOW() - INTERVAL '16 days'),
    (r2, 2,  'accuracy', 0.672, NOW() - INTERVAL '16 days'),
    (r2, 3,  'accuracy', 0.721, NOW() - INTERVAL '16 days'),
    (r2, 4,  'accuracy', 0.768, NOW() - INTERVAL '16 days'),
    (r2, 5,  'accuracy', 0.801, NOW() - INTERVAL '16 days'),
    (r2, 6,  'accuracy', 0.834, NOW() - INTERVAL '16 days'),
    (r2, 7,  'accuracy', 0.859, NOW() - INTERVAL '16 days'),
    (r2, 8,  'accuracy', 0.878, NOW() - INTERVAL '16 days'),
    (r2, 9,  'accuracy', 0.896, NOW() - INTERVAL '16 days'),
    (r2, 10, 'accuracy', 0.912, NOW() - INTERVAL '16 days'),
    (r2, 1,  'loss', 0.912, NOW() - INTERVAL '16 days'),
    (r2, 2,  'loss', 0.789, NOW() - INTERVAL '16 days'),
    (r2, 3,  'loss', 0.678, NOW() - INTERVAL '16 days'),
    (r2, 4,  'loss', 0.567, NOW() - INTERVAL '16 days'),
    (r2, 5,  'loss', 0.478, NOW() - INTERVAL '16 days'),
    (r2, 6,  'loss', 0.401, NOW() - INTERVAL '16 days'),
    (r2, 7,  'loss', 0.345, NOW() - INTERVAL '16 days'),
    (r2, 8,  'loss', 0.298, NOW() - INTERVAL '16 days'),
    (r2, 9,  'loss', 0.256, NOW() - INTERVAL '16 days'),
    (r2, 10, 'loss', 0.221, NOW() - INTERVAL '16 days');
 
-- Run 3 metrics (accuracy reaches 0.878)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r3, 1,  'accuracy', 0.567, NOW() - INTERVAL '15 days'),
    (r3, 2,  'accuracy', 0.634, NOW() - INTERVAL '15 days'),
    (r3, 3,  'accuracy', 0.689, NOW() - INTERVAL '15 days'),
    (r3, 4,  'accuracy', 0.723, NOW() - INTERVAL '15 days'),
    (r3, 5,  'accuracy', 0.756, NOW() - INTERVAL '15 days'),
    (r3, 6,  'accuracy', 0.789, NOW() - INTERVAL '15 days'),
    (r3, 7,  'accuracy', 0.812, NOW() - INTERVAL '15 days'),
    (r3, 8,  'accuracy', 0.834, NOW() - INTERVAL '15 days'),
    (r3, 9,  'accuracy', 0.856, NOW() - INTERVAL '15 days'),
    (r3, 10, 'accuracy', 0.878, NOW() - INTERVAL '15 days'),
    (r3, 1,  'loss', 0.978, NOW() - INTERVAL '15 days'),
    (r3, 2,  'loss', 0.856, NOW() - INTERVAL '15 days'),
    (r3, 3,  'loss', 0.745, NOW() - INTERVAL '15 days'),
    (r3, 4,  'loss', 0.645, NOW() - INTERVAL '15 days'),
    (r3, 5,  'loss', 0.556, NOW() - INTERVAL '15 days'),
    (r3, 6,  'loss', 0.478, NOW() - INTERVAL '15 days'),
    (r3, 7,  'loss', 0.412, NOW() - INTERVAL '15 days'),
    (r3, 8,  'loss', 0.356, NOW() - INTERVAL '15 days'),
    (r3, 9,  'loss', 0.312, NOW() - INTERVAL '15 days'),
    (r3, 10, 'loss', 0.278, NOW() - INTERVAL '15 days');
 
-- Run 4 metrics (accuracy reaches 0.901)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r4, 1,  'accuracy', 0.589, NOW() - INTERVAL '14 days'),
    (r4, 2,  'accuracy', 0.656, NOW() - INTERVAL '14 days'),
    (r4, 3,  'accuracy', 0.712, NOW() - INTERVAL '14 days'),
    (r4, 4,  'accuracy', 0.754, NOW() - INTERVAL '14 days'),
    (r4, 5,  'accuracy', 0.789, NOW() - INTERVAL '14 days'),
    (r4, 6,  'accuracy', 0.821, NOW() - INTERVAL '14 days'),
    (r4, 7,  'accuracy', 0.848, NOW() - INTERVAL '14 days'),
    (r4, 8,  'accuracy', 0.869, NOW() - INTERVAL '14 days'),
    (r4, 9,  'accuracy', 0.887, NOW() - INTERVAL '14 days'),
    (r4, 10, 'accuracy', 0.901, NOW() - INTERVAL '14 days'),
    (r4, 1,  'loss', 0.934, NOW() - INTERVAL '14 days'),
    (r4, 2,  'loss', 0.812, NOW() - INTERVAL '14 days'),
    (r4, 3,  'loss', 0.698, NOW() - INTERVAL '14 days'),
    (r4, 4,  'loss', 0.598, NOW() - INTERVAL '14 days'),
    (r4, 5,  'loss', 0.512, NOW() - INTERVAL '14 days'),
    (r4, 6,  'loss', 0.438, NOW() - INTERVAL '14 days'),
    (r4, 7,  'loss', 0.378, NOW() - INTERVAL '14 days'),
    (r4, 8,  'loss', 0.325, NOW() - INTERVAL '14 days'),
    (r4, 9,  'loss', 0.281, NOW() - INTERVAL '14 days'),
    (r4, 10, 'loss', 0.245, NOW() - INTERVAL '14 days');
 
-- Run 5 metrics (worst run — accuracy only reaches 0.743)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r5, 1,  'accuracy', 0.512, NOW() - INTERVAL '13 days'),
    (r5, 2,  'accuracy', 0.556, NOW() - INTERVAL '13 days'),
    (r5, 3,  'accuracy', 0.589, NOW() - INTERVAL '13 days'),
    (r5, 4,  'accuracy', 0.612, NOW() - INTERVAL '13 days'),
    (r5, 5,  'accuracy', 0.634, NOW() - INTERVAL '13 days'),
    (r5, 6,  'accuracy', 0.667, NOW() - INTERVAL '13 days'),
    (r5, 7,  'accuracy', 0.698, NOW() - INTERVAL '13 days'),
    (r5, 8,  'accuracy', 0.712, NOW() - INTERVAL '13 days'),
    (r5, 9,  'accuracy', 0.728, NOW() - INTERVAL '13 days'),
    (r5, 10, 'accuracy', 0.743, NOW() - INTERVAL '13 days'),
    (r5, 1,  'loss', 1.123, NOW() - INTERVAL '13 days'),
    (r5, 2,  'loss', 1.045, NOW() - INTERVAL '13 days'),
    (r5, 3,  'loss', 0.967, NOW() - INTERVAL '13 days'),
    (r5, 4,  'loss', 0.898, NOW() - INTERVAL '13 days'),
    (r5, 5,  'loss', 0.834, NOW() - INTERVAL '13 days'),
    (r5, 6,  'loss', 0.778, NOW() - INTERVAL '13 days'),
    (r5, 7,  'loss', 0.723, NOW() - INTERVAL '13 days'),
    (r5, 8,  'loss', 0.678, NOW() - INTERVAL '13 days'),
    (r5, 9,  'loss', 0.645, NOW() - INTERVAL '13 days'),
    (r5, 10, 'loss', 0.612, NOW() - INTERVAL '13 days');
 
-- Run 6 metrics (ROGUE RUN — accuracy collapses to 0.41)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r6, 1,  'accuracy', 0.523, NOW() - INTERVAL '12 days'),
    (r6, 2,  'accuracy', 0.489, NOW() - INTERVAL '12 days'),
    (r6, 3,  'accuracy', 0.467, NOW() - INTERVAL '12 days'),
    (r6, 4,  'accuracy', 0.445, NOW() - INTERVAL '12 days'),
    (r6, 5,  'accuracy', 0.432, NOW() - INTERVAL '12 days'),
    (r6, 6,  'accuracy', 0.428, NOW() - INTERVAL '12 days'),
    (r6, 7,  'accuracy', 0.419, NOW() - INTERVAL '12 days'),
    (r6, 8,  'accuracy', 0.412, NOW() - INTERVAL '12 days'),
    (r6, 9,  'accuracy', 0.408, NOW() - INTERVAL '12 days'),
    (r6, 10, 'accuracy', 0.410, NOW() - INTERVAL '12 days'),
    (r6, 1,  'loss', 1.456, NOW() - INTERVAL '12 days'),
    (r6, 2,  'loss', 1.534, NOW() - INTERVAL '12 days'),
    (r6, 3,  'loss', 1.612, NOW() - INTERVAL '12 days'),
    (r6, 4,  'loss', 1.689, NOW() - INTERVAL '12 days'),
    (r6, 5,  'loss', 1.723, NOW() - INTERVAL '12 days'),
    (r6, 6,  'loss', 1.756, NOW() - INTERVAL '12 days'),
    (r6, 7,  'loss', 1.789, NOW() - INTERVAL '12 days'),
    (r6, 8,  'loss', 1.812, NOW() - INTERVAL '12 days'),
    (r6, 9,  'loss', 1.834, NOW() - INTERVAL '12 days'),
    (r6, 10, 'loss', 1.856, NOW() - INTERVAL '12 days');
 
-- Run 10 metrics (revived run — finally works, accuracy 0.889)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r10, 1,  'accuracy', 0.612, NOW() - INTERVAL '7 days'),
    (r10, 2,  'accuracy', 0.678, NOW() - INTERVAL '7 days'),
    (r10, 3,  'accuracy', 0.723, NOW() - INTERVAL '7 days'),
    (r10, 4,  'accuracy', 0.756, NOW() - INTERVAL '7 days'),
    (r10, 5,  'accuracy', 0.789, NOW() - INTERVAL '7 days'),
    (r10, 6,  'accuracy', 0.812, NOW() - INTERVAL '7 days'),
    (r10, 7,  'accuracy', 0.834, NOW() - INTERVAL '7 days'),
    (r10, 8,  'accuracy', 0.856, NOW() - INTERVAL '7 days'),
    (r10, 9,  'accuracy', 0.872, NOW() - INTERVAL '7 days'),
    (r10, 10, 'accuracy', 0.889, NOW() - INTERVAL '7 days'),
    (r10, 1,  'loss', 0.912, NOW() - INTERVAL '7 days'),
    (r10, 2,  'loss', 0.798, NOW() - INTERVAL '7 days'),
    (r10, 3,  'loss', 0.689, NOW() - INTERVAL '7 days'),
    (r10, 4,  'loss', 0.589, NOW() - INTERVAL '7 days'),
    (r10, 5,  'loss', 0.501, NOW() - INTERVAL '7 days'),
    (r10, 6,  'loss', 0.432, NOW() - INTERVAL '7 days'),
    (r10, 7,  'loss', 0.374, NOW() - INTERVAL '7 days'),
    (r10, 8,  'loss', 0.323, NOW() - INTERVAL '7 days'),
    (r10, 9,  'loss', 0.281, NOW() - INTERVAL '7 days'),
    (r10, 10, 'loss', 0.247, NOW() - INTERVAL '7 days');
 
-- Run 11 metrics (LSTM — accuracy 0.891)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r11, 1,  'accuracy', 0.634, NOW() - INTERVAL '11 days'),
    (r11, 2,  'accuracy', 0.698, NOW() - INTERVAL '11 days'),
    (r11, 3,  'accuracy', 0.745, NOW() - INTERVAL '11 days'),
    (r11, 4,  'accuracy', 0.778, NOW() - INTERVAL '11 days'),
    (r11, 5,  'accuracy', 0.809, NOW() - INTERVAL '11 days'),
    (r11, 6,  'accuracy', 0.834, NOW() - INTERVAL '11 days'),
    (r11, 7,  'accuracy', 0.852, NOW() - INTERVAL '11 days'),
    (r11, 8,  'accuracy', 0.867, NOW() - INTERVAL '11 days'),
    (r11, 9,  'accuracy', 0.879, NOW() - INTERVAL '11 days'),
    (r11, 10, 'accuracy', 0.891, NOW() - INTERVAL '11 days'),
    (r11, 1,  'loss', 0.867, NOW() - INTERVAL '11 days'),
    (r11, 5,  'loss', 0.456, NOW() - INTERVAL '11 days'),
    (r11, 10, 'loss', 0.234, NOW() - INTERVAL '11 days');
 
-- Run 12 metrics (Transformer — accuracy 0.903)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r12, 1,  'accuracy', 0.589, NOW() - INTERVAL '10 days'),
    (r12, 2,  'accuracy', 0.645, NOW() - INTERVAL '10 days'),
    (r12, 3,  'accuracy', 0.712, NOW() - INTERVAL '10 days'),
    (r12, 4,  'accuracy', 0.756, NOW() - INTERVAL '10 days'),
    (r12, 5,  'accuracy', 0.798, NOW() - INTERVAL '10 days'),
    (r12, 6,  'accuracy', 0.834, NOW() - INTERVAL '10 days'),
    (r12, 7,  'accuracy', 0.856, NOW() - INTERVAL '10 days'),
    (r12, 8,  'accuracy', 0.874, NOW() - INTERVAL '10 days'),
    (r12, 9,  'accuracy', 0.889, NOW() - INTERVAL '10 days'),
    (r12, 10, 'accuracy', 0.903, NOW() - INTERVAL '10 days'),
    (r12, 1,  'loss', 0.912, NOW() - INTERVAL '10 days'),
    (r12, 5,  'loss', 0.489, NOW() - INTERVAL '10 days'),
    (r12, 10, 'loss', 0.212, NOW() - INTERVAL '10 days');
 
-- Run 14 metrics (Feature Engineering — accuracy 0.867)
INSERT INTO public.metrics (run_id, epoch, metric_name, metric_value, logged_at) VALUES
    (r14, 1,  'accuracy', 0.612, NOW() - INTERVAL '13 days'),
    (r14, 2,  'accuracy', 0.667, NOW() - INTERVAL '13 days'),
    (r14, 3,  'accuracy', 0.712, NOW() - INTERVAL '13 days'),
    (r14, 4,  'accuracy', 0.745, NOW() - INTERVAL '13 days'),
    (r14, 5,  'accuracy', 0.778, NOW() - INTERVAL '13 days'),
    (r14, 6,  'accuracy', 0.801, NOW() - INTERVAL '13 days'),
    (r14, 7,  'accuracy', 0.823, NOW() - INTERVAL '13 days'),
    (r14, 8,  'accuracy', 0.843, NOW() - INTERVAL '13 days'),
    (r14, 9,  'accuracy', 0.856, NOW() - INTERVAL '13 days'),
    (r14, 10, 'accuracy', 0.867, NOW() - INTERVAL '13 days'),
    (r14, 1,  'loss', 0.923, NOW() - INTERVAL '13 days'),
    (r14, 5,  'loss', 0.512, NOW() - INTERVAL '13 days'),
    (r14, 10, 'loss', 0.267, NOW() - INTERVAL '13 days');
 
 
-- =============================================================================
-- GRAVEYARD
-- =============================================================================
 
INSERT INTO public.graveyard (run_id, failure_reason, archived_at)
VALUES
    (r8,  'Out of memory — batch size 256 too large for available GPU RAM', NOW() - INTERVAL '11 days'),
    (r9,  'Still OOM at epoch 3 despite reducing batch size — gradient accumulation needed', NOW() - INTERVAL '9 days'),
    (r13, 'CUDA out of memory — GRU with 512 hidden units too large for 8GB GPU', NOW() - INTERVAL '9 days'),
    (r15, 'Loss diverged immediately — raw features without scaling cause gradient explosion', NOW() - INTERVAL '12 days');
 
 
-- =============================================================================
-- SCORES — pre-calculated for all completed runs
-- =============================================================================
 
-- Completed runs: r1, r2, r3, r4, r5, r6, r10, r11, r12, r14
-- Scores based on accuracy, duration, memory (normalised)
 
INSERT INTO public.scores (run_id, composite_score, accuracy_score, speed_score, memory_score, weights_snapshot, calculated_at)
VALUES
    (r1,  0.8821, 0.9340, 0.7800, 0.7650, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '17 days'),
    (r2,  0.8634, 0.9120, 0.8100, 0.7890, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '16 days'),
    (r3,  0.8312, 0.8780, 0.8450, 0.7120, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '15 days'),
    (r4,  0.8567, 0.9010, 0.8700, 0.7450, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '14 days'),
    (r5,  0.6934, 0.7430, 0.6200, 0.5890, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '13 days'),
    (r6,  0.3821, 0.4100, 0.7900, 0.8100, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '12 days'),
    (r10, 0.8234, 0.8890, 0.7600, 0.8230, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '7 days'),
    (r11, 0.8345, 0.8910, 0.6700, 0.6450, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '11 days'),
    (r12, 0.8456, 0.9030, 0.5800, 0.5670, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '10 days'),
    (r14, 0.8123, 0.8670, 0.8900, 0.8780, '{"accuracy": 0.6, "speed": 0.25, "memory": 0.15}'::jsonb, NOW() - INTERVAL '13 days');
 
 
-- =============================================================================
-- ALERTS
-- =============================================================================
 
INSERT INTO public.alerts (run_id, experiment_id, user_id, alert_type, message, dismissed_at, created_at)
VALUES
    -- Active alerts
    (r6,  e_lr_sweep, u_suyash, 'rogue_run',
     'Rogue run detected. Final accuracy of 41.0% is 4.2 standard deviations from the experiment mean of 87.3%. This run performed surprisingly poorly.',
     NULL, NOW() - INTERVAL '12 days'),
 
    (r5,  e_lr_sweep, u_suyash, 'accuracy_regression',
     'Accuracy regression detected. Current accuracy 74.3% is below your personal best of 93.4%.',
     NULL, NOW() - INTERVAL '13 days'),
 
    (r7,  e_lr_sweep, u_suyash, 'duration_anomaly',
     'Duration anomaly detected. This run has been running for 120.0 minutes, which is more than 3x the experiment average of 42.0 minutes.',
     NULL, NOW() - INTERVAL '1 hour'),
 
    (r4,  e_lr_sweep, u_suyash, 'duplicate_dna',
     'Duplicate configuration detected. Run with same parameters was previously attempted. Check the leaderboard before starting this run.',
     NULL, NOW() - INTERVAL '14 days'),
 
    -- Dismissed alerts (to show dismiss feature)
    (r3,  e_lr_sweep, u_suyash, 'accuracy_regression',
     'Accuracy regression detected. SGD optimizer performing below Adam baseline.',
     NOW() - INTERVAL '14 days', NOW() - INTERVAL '15 days'),
 
    (r13, e_arch, u_suyash, 'duration_anomaly',
     'Run terminated early due to OOM error. Duration anomaly recorded.',
     NOW() - INTERVAL '8 days', NOW() - INTERVAL '9 days');
 
 
-- =============================================================================
-- ANNOTATIONS
-- =============================================================================
 
INSERT INTO public.annotations (run_id, user_id, comment, created_at, updated_at)
VALUES
    (r1, u_yashashwi,
     'Best result so far! LR=0.001 with Adam is clearly the sweet spot. Should use this as our baseline for the next experiment.',
     NOW() - INTERVAL '16 days', NOW() - INTERVAL '16 days'),
 
    (r5, u_suyash,
     'As expected — LR=0.1 is way too high for this dataset. Loss never converged. Marking this configuration as blacklisted.',
     NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days'),
 
    (r6, u_manaswi,
     'Rogue run confirmed — training collapsed completely by epoch 3. The LR=0.5 completely destroyed gradients. Do not retry.',
     NOW() - INTERVAL '11 days', NOW() - INTERVAL '11 days'),
 
    (r10, u_yashashwi,
     'Revival finally worked! Adding gradient clipping was the key fix. 88.9% accuracy after 3 attempts — great persistence.',
     NOW() - INTERVAL '6 days', NOW() - INTERVAL '6 days');
 
 
-- =============================================================================
-- REFRESH LEADERBOARD VIEW
-- =============================================================================
 
PERFORM public.refresh_leaderboard();
 
RAISE NOTICE 'Seed data inserted successfully!';
RAISE NOTICE 'Projects: 2, Experiments: 4, Runs: 15, Metrics: ~160 rows';
RAISE NOTICE 'Graveyard: 4 entries, Family tree: 3 generations (r8 -> r9 -> r10)';
RAISE NOTICE 'Rogue run: r6 (accuracy 41%%), Active alerts: 4, Dismissed: 2';
RAISE NOTICE 'Annotations: 4 comments across runs';
 
END $$;