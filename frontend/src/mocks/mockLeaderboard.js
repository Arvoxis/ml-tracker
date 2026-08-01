export const mockLeaderboard = [
  {
    run_id: '1',
    run_name: 'LR 0.01 - Adam',
    composite_score: 0.91,
    accuracy_score: 0.94,
    speed_score: 0.85,
    memory_score: 0.88,
    calculated_at: '2026-07-20T10:35:00Z',
  },
  {
    run_id: '3',
    run_name: 'Batch 128 Test',
    composite_score: 0.55,
    accuracy_score: 0.60,
    speed_score: 0.90,
    memory_score: 0.40,
    calculated_at: '2026-07-22T14:20:00Z',
  },
  {
    run_id: '5',
    run_name: 'Deep Net v2',
    composite_score: 0.87,
    accuracy_score: 0.89,
    speed_score: 0.80,
    memory_score: 0.82,
    calculated_at: '2026-07-23T11:00:00Z',
  },
  {
    run_id: '6',
    run_name: 'Wide Net v1',
    composite_score: 0.79,
    accuracy_score: 0.83,
    speed_score: 0.70,
    memory_score: 0.75,
    calculated_at: '2026-07-24T09:00:00Z',
  },
]

export const mockWeights = {
  accuracy_weight: 0.6,
  speed_weight: 0.25,
  memory_weight: 0.15,
}