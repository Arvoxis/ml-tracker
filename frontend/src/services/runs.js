// Run endpoints incl. metric logging, completion, lineage, comparison.
// Backend: /api/runs  (API-CONTRACTS §1.5, §1.6, §1.9-lineage)
import { apiClient } from './api'

// GET /api/runs?experiment_id=&status=&is_rogue=  -> run rows
export function getRuns(experimentId, { status, isRogue } = {}) {
  const params = { experiment_id: experimentId }
  if (status != null) params.status = status
  if (isRogue != null) params.is_rogue = isRogue
  return apiClient.get('/api/runs', { params })
}

export function getRun(runId) {
  return apiClient.get(`/api/runs/${runId}`)
}

// GET /api/runs/{id}/lineage -> the run's family tree (root -> children)
export function getLineage(runId) {
  return apiClient.get(`/api/runs/${runId}/lineage`)
}

// GET /api/runs/compare?a=<runId>&b=<runId>  -> side-by-side of two runs
export function compareRuns(runIdA, runIdB) {
  return apiClient.get('/api/runs/compare', { params: { a: runIdA, b: runIdB } })
}

// POST /api/runs/check-dna -> { duplicate: bool, ... } — warn before a dup run
export function checkDna(experimentId, parameters) {
  return apiClient.post('/api/runs/check-dna', { experiment_id: experimentId, parameters })
}

export function createRun({ experiment_id, name, parameters, parent_run_id }) {
  return apiClient.post('/api/runs', { experiment_id, name, parameters, parent_run_id })
}

export function logMetric(runId, { epoch, metric_name, metric_value }) {
  return apiClient.post(`/api/runs/${runId}/metrics`, { epoch, metric_name, metric_value })
}

export function completeRun(runId, { memory_mb } = {}) {
  return apiClient.patch(`/api/runs/${runId}/complete`, { memory_mb })
}

export function failRun(runId, failureReason) {
  return apiClient.patch(`/api/runs/${runId}/fail`, { failure_reason: failureReason })
}
