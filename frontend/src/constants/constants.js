// Run status values — must match the CHECK constraint on runs.status in schema.sql
export const RUN_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
  ARCHIVED: 'archived',
}

// Alert types — must match the CHECK constraint on alerts.alert_type in schema.sql
export const ALERT_TYPE = {
  ACCURACY_REGRESSION: 'accuracy_regression',
  DURATION_ANOMALY: 'duration_anomaly',
  DUPLICATE_DNA: 'duplicate_dna',
  ROGUE_RUN: 'rogue_run',
}