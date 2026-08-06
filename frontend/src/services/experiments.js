// Experiment + metric-weights endpoints.
// getExperiments is cached per-project for the session (see cache.js) — the
// Dashboard expand, Leaderboard picker, and Comparison picker all request it.
// Backend: /api/experiments  (API-CONTRACTS §1.4)
import { apiClient } from './api'
import { cached, invalidate } from './cache'

// GET /api/experiments?project_id=  -> ExperimentOut[]
// ExperimentOut = id, project_id, name, description, goal_metric, run_count, created_at
// NOTE: there is no `last_run_at` field on the backend (the mock had one).
export function getExperiments(projectId) {
  return cached(`exp:${projectId}`, () =>
    apiClient.get('/api/experiments', { params: { project_id: projectId } })
  )
}

export function createExperiment({ project_id, name, description, goal_metric }) {
  return apiClient
    .post('/api/experiments', { project_id, name, description, goal_metric })
    .then((r) => {
      invalidate(`exp:${project_id}`) // this project's experiment list changed
      invalidate('projects') // its experiment_count changed too
      return r
    })
}

export function getExperiment(experimentId) {
  return apiClient.get(`/api/experiments/${experimentId}`)
}

// GET /api/experiments/{id}/weights -> { accuracy_weight, speed_weight, memory_weight }
export function getWeights(experimentId) {
  return apiClient.get(`/api/experiments/${experimentId}/weights`)
}

// PUT /api/experiments/{id}/weights — the three must sum to 1.0
export function setWeights(experimentId, { accuracy_weight, speed_weight, memory_weight }) {
  return apiClient.put(`/api/experiments/${experimentId}/weights`, {
    accuracy_weight,
    speed_weight,
    memory_weight,
  })
}
