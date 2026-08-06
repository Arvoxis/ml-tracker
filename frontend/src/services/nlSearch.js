// Natural-language search. Backend: /api/nl-search  (API-CONTRACTS §1.11)
// English -> SQL -> safety check -> read-only execution -> rows.
import { apiClient } from './api'

// POST /api/nl-search { question }
// -> { question, sql, columns, rows, row_count, execution_ms, cache_hit }
// On an unsafe/rejected query the API returns 400 UNSAFE_SQL but still includes
// the generated `sql` (in the error body) so the UI can show it.
export function nlSearch(question) {
  return apiClient.post('/api/nl-search', { question })
}

// GET /api/nl-search/history -> recent { query_text, generated_sql, executed_at }
export function getSearchHistory() {
  return apiClient.get('/api/nl-search/history')
}
