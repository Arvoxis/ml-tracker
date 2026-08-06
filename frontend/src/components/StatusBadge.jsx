import { RUN_STATUS, ALERT_TYPE } from '../constants/constants'

const STATUS_CLASS = {
  [RUN_STATUS.COMPLETED]: 'badge-completed',
  [RUN_STATUS.RUNNING]: 'badge-running',
  [RUN_STATUS.FAILED]: 'badge-failed',
  [RUN_STATUS.PENDING]: 'badge-pending',
  [RUN_STATUS.ARCHIVED]: 'badge-archived',
}

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_CLASS[status] || 'badge-pending'}`}>{status}</span>
}

const ALERT_CLASS = {
  [ALERT_TYPE.ACCURACY_REGRESSION]: 'badge-failed',
  [ALERT_TYPE.DURATION_ANOMALY]: 'badge-warn',
  [ALERT_TYPE.DUPLICATE_DNA]: 'badge-warn',
  [ALERT_TYPE.ROGUE_RUN]: 'badge-rogue',
}

export function AlertBadge({ type }) {
  return (
    <span className={`badge ${ALERT_CLASS[type] || 'badge-pending'}`}>
      {(type || '').replace(/_/g, ' ')}
    </span>
  )
}

export default StatusBadge
