// Alert endpoints. Backend: /api/alerts  (API-CONTRACTS §1.8) — read + dismiss.
import { apiClient } from './api'

// GET /api/alerts?active=true&experiment_id=
export function getAlerts({ active = true, experimentId } = {}) {
  const params = { active }
  if (experimentId != null) params.experiment_id = experimentId
  return apiClient.get('/api/alerts', { params })
}

export function dismissAlert(alertId) {
  return apiClient.patch(`/api/alerts/${alertId}/dismiss`)
}

export function dismissAllAlerts() {
  return apiClient.patch('/api/alerts/dismiss-all')
}
