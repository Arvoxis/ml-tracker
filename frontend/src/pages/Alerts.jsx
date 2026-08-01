import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { mockAlerts } from '../mocks/mockAlerts'
import { ALERT_TYPE } from '../constants/constants'
import { supabase } from '../services/supabaseClient'

function AlertBadge({ type }) {
  const colors = {
    [ALERT_TYPE.ACCURACY_REGRESSION]: 'red',
    [ALERT_TYPE.DURATION_ANOMALY]: 'orange',
    [ALERT_TYPE.DUPLICATE_DNA]: '#b8860b', // dark yellow, readable on white
    [ALERT_TYPE.ROGUE_RUN]: 'purple',
  }
  return (
    <span style={{ color: colors[type] || 'black', fontWeight: 'bold' }}>
      {type.replace(/_/g, ' ')}
    </span>
  )
}

function Alerts() {
  const [alerts, setAlerts] = useState(mockAlerts.filter((a) => !a.dismissed_at))
  useEffect(() => {
  const channel = supabase
    .channel('alerts-realtime')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'alerts' },
      (payload) => {
        console.log('New alert received:', payload.new)
        setAlerts((currentAlerts) => [payload.new, ...currentAlerts])
      }
    )
    .subscribe()

  // Cleanup: close the subscription when leaving this page
  return () => {
    supabase.removeChannel(channel)
  }
}, [])

  const handleDismiss = (alertId) => {
    // later: PATCH /alerts/{id}/dismiss
    setAlerts(alerts.filter((a) => a.id !== alertId))
  }

  if (alerts.length === 0) {
    return (
      <div>
        <h1>Alerts</h1>
        <p>No active alerts.</p>
      </div>
    )
  }

  return (
    <div>
      <h1>Alerts</h1>
      {alerts.map((alert) => (
        <div
          key={alert.id}
          style={{ border: '1px solid #ccc', padding: '12px', margin: '8px 0' }}
        >
          <AlertBadge type={alert.alert_type} />
          <p>{alert.message}</p>
          <p>
            Run: <Link to={`/runs/${alert.run_id}`}>{alert.run_name}</Link>
            {' · '}
            {new Date(alert.created_at).toLocaleString()}
          </p>
          <button onClick={() => handleDismiss(alert.id)}>Dismiss</button>
        </div>
      ))}
    </div>
  )
}

export default Alerts