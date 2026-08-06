// Annotation (run comments) endpoints. Backend mounts these under /api
// (API-CONTRACTS §1.10).
import { apiClient } from './api'

// GET /api/runs/{runId}/annotations
export function getAnnotations(runId) {
  return apiClient.get(`/api/runs/${runId}/annotations`)
}

// POST /api/runs/{runId}/annotations -> the created annotation
export function addAnnotation(runId, comment) {
  return apiClient.post(`/api/runs/${runId}/annotations`, { comment })
}

export function deleteAnnotation(annotationId) {
  return apiClient.delete(`/api/annotations/${annotationId}`)
}
