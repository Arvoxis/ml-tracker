// Project endpoints. Every function returns the parsed response body
// (the api.js interceptor already unwraps response.data), so callers just
// `const projects = await getProjects()`.
//
// getProjects is cached for the session (see cache.js) because it's fetched on
// the Dashboard, Leaderboard picker, and Comparison picker — refetching it each
// time is the main cause of slow navigation. Mutations invalidate the cache.
//
// Backend: /api/projects  (API-CONTRACTS §1.3)
import { apiClient } from './api'
import { cached, invalidate } from './cache'

// GET /api/projects -> ProjectOut[]  (id, name, description, domain, experiment_count, created_at)
export function getProjects() {
  return cached('projects', () => apiClient.get('/api/projects'))
}

// POST /api/projects -> the created ProjectOut
export function createProject({ name, description, domain }) {
  return apiClient.post('/api/projects', { name, description, domain }).then((r) => {
    invalidate('projects')
    return r
  })
}

export function getProject(projectId) {
  return apiClient.get(`/api/projects/${projectId}`)
}

export function updateProject(projectId, patch) {
  return apiClient.patch(`/api/projects/${projectId}`, patch).then((r) => {
    invalidate('projects')
    return r
  })
}

export function deleteProject(projectId) {
  return apiClient.delete(`/api/projects/${projectId}`).then((r) => {
    invalidate('projects')
    return r
  })
}
