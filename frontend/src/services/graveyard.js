// Graveyard & revival endpoints. Backend: /api/graveyard  (API-CONTRACTS §1.9)
import { apiClient } from './api'

// GET /api/graveyard?experiment_id=  -> failed/archived runs with failure_reason
export function getGraveyard(experimentId) {
  const params = experimentId != null ? { experiment_id: experimentId } : {}
  return apiClient.get('/api/graveyard', { params })
}

export function editFailureReason(runId, failureReason) {
  return apiClient.patch(`/api/graveyard/${runId}`, { failure_reason: failureReason })
}

// POST /api/graveyard/{runId}/revive -> brings a dead run back as a new active run
export function reviveRun(runId) {
  return apiClient.post(`/api/graveyard/${runId}/revive`)
}
