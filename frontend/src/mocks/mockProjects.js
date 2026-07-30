export const mockProjects = [
  {
    id: 'proj-1',
    name: 'Spam Classifier',
    description: 'Detecting spam emails using various models',
    domain: 'NLP',
    experiments: [
      {
        id: 'exp-1',
        name: 'Learning Rate Tuning',
        goal_metric: 'accuracy',
        run_count: 5,
        last_run_at: '2026-07-25T10:00:00Z',
      },
      {
        id: 'exp-2',
        name: 'Optimizer Comparison',
        goal_metric: 'f1_score',
        run_count: 3,
        last_run_at: '2026-07-20T09:00:00Z',
      },
    ],
  },
  {
    id: 'proj-2',
    name: 'Image Classifier',
    description: 'CNN based image classification',
    domain: 'Computer Vision',
    experiments: [
      {
        id: 'exp-3',
        name: 'Batch Size Sweep',
        goal_metric: 'accuracy',
        run_count: 8,
        last_run_at: '2026-07-27T15:30:00Z',
      },
    ],
  },
]