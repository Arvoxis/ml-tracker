// Simulates what POST /nl-search would return.
// Later: replace with a real api.post('/nl-search', { query }) call.
export function mockNLSearchResponse(query) {
  const lower = query.toLowerCase()

  if (lower.includes('unsafe') || lower.includes('delete')) {
    return { error: 'Query was rejected — only read-only SQL is permitted.' }
  }

  return {
    generated_sql: `SELECT name, status, parameters->>'learning_rate' AS learning_rate\nFROM runs\nWHERE status = 'completed'\nORDER BY created_at DESC;`,
    results: [
      { name: 'LR 0.01 - Adam', status: 'completed', learning_rate: '0.01' },
      { name: 'Deep Net v2 (revived)', status: 'completed', learning_rate: '0.05' },
    ],
  }
}