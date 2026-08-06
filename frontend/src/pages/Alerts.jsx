import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ALERT_TYPE } from '../constants/constants'
import { supabase } from '../services/supabaseClient'
import { getAlerts, dismissAlert, dismissAllAlerts } from '../services/alerts'

function AlertBadge({ type }) {
  const colors = {
    [ALERT_TYPE.ACCURACY_REGRESSION]: 'red',
    [ALERT_TYPE.DURATION_ANOMALY]: 'orange',
    [ALERT_TYPE.DUPLICATE_DNA]: '#b8860b', // dark yellow, readable on white
    [ALERT_TYPE.ROGUE_RUN]: 'purple',
  }
  return (
    <span style={{ color: colors[type] || 'black', fontWeight: 'bold' }}>
      {(type || '').replace(/_/g, ' ')}
    </span>
  )
}

function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAlerts = async () => {
    setLoading(true)
    setError('')
    try {
      setAlerts(await getAlerts({ active: true }))
    } catch (err) {
      setError(err.message || 'Failed to load alerts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAlerts()
  }, [])

  // Bonus (from Yashi's setup): live-append new alerts pushed by Supabase
  // realtime. Newly-pushed rows carry raw column names and no run_name.
  useEffect(() => {
    const channel = supabase
      .channel('alerts-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'alerts' },
        (payload) => {
          setAlerts((current) => [payload.new, ...current])
        }
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleDismiss = async (alertId) => {
    try {
      await dismissAlert(alertId)
      setAlerts((current) => current.filter((a) => a.id !== alertId))
    } catch (err) {
      setError(err.message || 'Failed to dismiss alert')
    }
  }

  const handleDismissAll = async () => {
    try {
      await dismissAllAlerts()
      setAlerts([])
    } catch (err) {
      setError(err.message || 'Failed to dismiss all')
    }
  }

  if (loading) return <p>Loading alerts…</p>

  return (
    <div>
      <h1>Alerts</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {alerts.length === 0 ? (
        <p>No active alerts.</p>
      ) : (
        <>
          <button onClick={handleDismissAll}>Dismiss all</button>
          {alerts.map((alert) => (
            <div
              key={alert.id}
              style={{ border: '1px solid #ccc', padding: '12px', margin: '8px 0' }}
            >
              <AlertBadge type={alert.alert_type} />
              <p>{alert.message}</p>
              <p>
                Run: <Link to={`/runs/${alert.run_id}`}>{alert.run_name || alert.run_id}</Link>
                {' · '}
                {new Date(alert.created_at).toLocaleString()}
              </p>
              <button onClick={() => handleDismiss(alert.id)}>Dismiss</button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

export default Alerts
