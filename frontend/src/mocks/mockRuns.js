export const mockRuns = [
  {
    id: '1',
    name: 'LR 0.01 - Adam',
    status: 'completed',
    parameters: { learning_rate: 0.01, batch_size: 32, epochs: 20 },
    duration_seconds: 145.2,
    created_at: '2026-07-20T10:30:00Z',
  },
  {
    id: '2',
    name: 'LR 0.001 - SGD',
    status: 'running',
    parameters: { learning_rate: 0.001, batch_size: 64, epochs: 50 },
    duration_seconds: null,
    created_at: '2026-07-21T09:00:00Z',
  },
  {
    id: '3',
    name: 'Batch 128 Test',
    status: 'failed',
    parameters: { learning_rate: 0.05, batch_size: 128, epochs: 10 },
    duration_seconds: 32.9,
    created_at: '2026-07-22T14:15:00Z',
  },
  {
    id: '4',
    name: 'Baseline Run',
    status: 'pending',
    parameters: { learning_rate: 0.01, batch_size: 32, epochs: 20 },
    duration_seconds: null,
    created_at: '2026-07-23T08:00:00Z',
  },
  {
    id: '5',
    name: 'Deep Net v2 (revived)',
    status: 'completed',
    parameters: { learning_rate: 0.05, batch_size: 128, epochs: 10 },
    duration_seconds: 40.1,
    created_at: '2026-07-29T10:00:00Z',
    parent_run_id: '3', // revived from "Batch 128 Test"
  },
]