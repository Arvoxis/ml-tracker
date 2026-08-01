// Simulates GET /runs/{id}/lineage — the full ancestor chain for a revived run,
// ordered from the original (root) run down to the current one.
export const mockLineage = {
  '5': [
    { id: '3', name: 'Batch 128 Test', status: 'failed', accuracy: 0.60 },
    { id: '5', name: 'Deep Net v2 (revived)', status: 'completed', accuracy: 0.89 },
  ],
}