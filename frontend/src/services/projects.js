// Project endpoints. Every function returns the parsed response body
// (the api.js interceptor already unwraps response.data), so callers just
// `const projects = await getProjects()`.
//
// Backend: /api/projects  (API-CONTRACTS §1.3)
import { apiClient } from './api'

// GET /api/projects -> ProjectOut[]  (id, name, description, domain, experiment_count, created_at)
export function getProjects() {
  return apiClient.get('/api/projects')
}

// POST /api/projects -> the created ProjectOut
export function createProject({ name, description, domain }) {
  return apiClient.post('/api/projects', { name, description, domain })
}

export function getProject(projectId) {
  return apiClient.get(`/api/projects/${projectId}`)
}

export function updateProject(projectId, patch) {
  return apiClient.patch(`/api/projects/${projectId}`, patch)
}

export function deleteProject(projectId) {
  return apiClient.delete(`/api/projects/${projectId}`)
}
