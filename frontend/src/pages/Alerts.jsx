import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../services/supabaseClient'
import { AlertBadge } from '../components/StatusBadge'
import { getAlerts, dismissAlert, dismissAllAlerts } from '../services/alerts'

function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAlerts = async () => {
    setLoading(true); setError('')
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

  // Bonus: live-append new alerts pushed by Supabase realtime.
  useEffect(() => {
    const channel = supabase
      .channel('alerts-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' },
        (payload) => setAlerts((current) => [payload.new, ...current]))
      .subscribe()
    return () => { supabase.removeChannel(channel) }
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

  return (
    <div className="page">
      <div className="page-head head-row">
        <div>
          <p className="eyebrow">Signals</p>
          <h1>Alerts</h1>
        </div>
        {alerts.length > 0 && (
          <div className="page-actions">
            <span className="mono faint" style={{ fontSize: 12 }}>{alerts.length} active</span>
            <button className="btn btn-ghost" onClick={handleDismissAll}>Dismiss all</button>
          </div>
        )}
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {loading ? (
        <div>{[0, 1, 2].map((i) => <div key={i} className="skeleton sk-row" style={{ height: 88 }} />)}</div>
      ) : alerts.length === 0 ? (
        <div className="card empty"><div className="empty-mark">✓</div><h3>All clear</h3><p className="muted">No active alerts right now.</p></div>
      ) : (
        <div className="stack">
          {alerts.map((alert) => (
            <div key={alert.id} className="card card-hover reveal">
              <div className="row-between">
                <AlertBadge type={alert.alert_type} />
                <button className="btn btn-ghost btn-sm" onClick={() => handleDismiss(alert.id)}>Dismiss</button>
              </div>
              <p className="mt" style={{ fontSize: 14.5 }}>{alert.message}</p>
              <div className="row mt-sm" style={{ gap: 8, fontSize: 12 }}>
                <Link to={`/runs/${alert.run_id}`} className="mono" style={{ color: 'var(--signal)' }}>{alert.run_name || String(alert.run_id).slice(0, 8)}</Link>
                <span className="faint">·</span>
                <span className="mono faint">{new Date(alert.created_at).toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Alerts
