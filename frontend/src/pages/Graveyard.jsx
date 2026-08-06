import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { timeAgo } from '../utils/timeAgo'
import { getGraveyard, editFailureReason, reviveRun } from '../services/graveyard'

function Graveyard() {
  const [graveyardRuns, setGraveyardRuns] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editedReason, setEditedReason] = useState('')
  const [reviveMessage, setReviveMessage] = useState(null)
  const navigate = useNavigate()

  const loadGraveyard = async () => {
    setLoading(true); setError('')
    try {
      setGraveyardRuns(await getGraveyard())
    } catch (err) {
      setError(err.message || 'Failed to load graveyard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGraveyard()
  }, [])

  const startEditing = (entry) => { setEditingId(entry.run_id); setEditedReason(entry.failure_reason || '') }

  const saveReason = async (runId) => {
    try {
      await editFailureReason(runId, editedReason)
      setGraveyardRuns((rows) => rows.map((g) => (g.run_id === runId ? { ...g, failure_reason: editedReason } : g)))
    } catch (err) {
      setError(err.message || 'Failed to update reason')
    } finally {
      setEditingId(null)
    }
  }

  const handleRevive = async (entry) => {
    try {
      const { new_run_id } = await reviveRun(entry.run_id)
      setGraveyardRuns((rows) => rows.filter((g) => g.run_id !== entry.run_id))
      setReviveMessage({ originalName: entry.run_name, newRunId: new_run_id })
    } catch (err) {
      setError(err.message || 'Failed to revive run')
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">Archive</p>
        <h1>Graveyard</h1>
        <p className="muted mt-sm">Failed runs rest here — edit the post-mortem, or revive one as a fresh run.</p>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {reviveMessage && (
        <div className="banner banner-ok">
          "{reviveMessage.originalName}" revived.&nbsp;
          <a onClick={() => navigate(`/runs/${reviveMessage.newRunId}`)} style={{ cursor: 'pointer', color: 'var(--signal)', textDecoration: 'underline' }}>View new run →</a>
        </div>
      )}

      {loading ? (
        <div>{[0, 1, 2].map((i) => <div key={i} className="skeleton sk-row" style={{ height: 96 }} />)}</div>
      ) : graveyardRuns.length === 0 && !reviveMessage ? (
        <div className="card empty"><div className="empty-mark">🪦</div><h3>The graveyard is empty</h3><p className="muted">No failed runs — everything's alive and well.</p></div>
      ) : (
        <div className="grid grid-auto">
          {graveyardRuns.map((entry) => (
            <div key={entry.run_id} className="card card-hover reveal" style={{ borderLeft: '3px solid var(--danger)' }}>
              <div className="row-between">
                <h3>{entry.run_name}</h3>
                {entry.is_revived && <span className="badge badge-completed">revived</span>}
              </div>
              <p className="eyebrow mt-sm">Archived {timeAgo(entry.archived_at)}</p>

              <div className="mt">
                <span className="label">Failure reason</span>
                {editingId === entry.run_id ? (
                  <input type="text" value={editedReason} onChange={(e) => setEditedReason(e.target.value)} onBlur={() => saveReason(entry.run_id)} autoFocus />
                ) : (
                  <p onClick={() => startEditing(entry)} style={{ cursor: 'pointer', fontSize: 13.5, color: 'var(--text)' }} title="Click to edit">
                    {entry.failure_reason || '—'} <span className="faint" style={{ fontSize: 11 }}>✎</span>
                  </p>
                )}
              </div>

              <button className="btn btn-ghost btn-sm mt" onClick={() => handleRevive(entry)}>↻ Revive run</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Graveyard
