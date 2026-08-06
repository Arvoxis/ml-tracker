// Leaderboard endpoint. Backend: /api/leaderboard  (API-CONTRACTS §1.7)
// Reads the materialised leaderboard_view (already ranked in SQL).
import { apiClient } from './api'

// GET /api/leaderboard/{experimentId}
// -> rows: rank, run_id, run_name, composite_score, accuracy_score,
//          speed_score, memory_score, calculated_at
export function getLeaderboard(experimentId) {
  return apiClient.get(`/api/leaderboard/${experimentId}`)
}
