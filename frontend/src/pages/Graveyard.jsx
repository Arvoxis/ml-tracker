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
    setLoading(true)
    setError('')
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

  const startEditing = (entry) => {
    setEditingId(entry.run_id)
    setEditedReason(entry.failure_reason || '')
  }

  const saveReason = async (runId) => {
    try {
      await editFailureReason(runId, editedReason)
      setGraveyardRuns((rows) =>
        rows.map((g) => (g.run_id === runId ? { ...g, failure_reason: editedReason } : g))
      )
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

  if (loading) return <p>Loading graveyard…</p>

  if (graveyardRuns.length === 0 && !reviveMessage) {
    return (
      <div>
        <h1>Graveyard</h1>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <p>No failed runs — nothing here yet.</p>
      </div>
    )
  }

  return (
    <div>
      <h1>Graveyard</h1>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {reviveMessage && (
        <div style={{ background: '#e6ffe6', padding: '12px', marginBottom: '12px' }}>
          "{reviveMessage.originalName}" was revived successfully.{' '}
          <a
            onClick={() => navigate(`/runs/${reviveMessage.newRunId}`)}
            style={{ cursor: 'pointer', color: 'blue' }}
          >
            View new run
          </a>
        </div>
      )}

      {graveyardRuns.map((entry) => (
        <div
          key={entry.run_id}
          style={{ border: '1px solid #ccc', padding: '12px', margin: '8px 0' }}
        >
          <strong>{entry.run_name}</strong>
          {entry.is_revived && <span style={{ color: 'green' }}> · revived</span>}
          <p>
            Archived: {new Date(entry.archived_at).toLocaleDateString()}
            {' · '}
            {timeAgo(entry.archived_at)}
          </p>

          {editingId === entry.run_id ? (
            <input
              type="text"
              value={editedReason}
              onChange={(e) => setEditedReason(e.target.value)}
              onBlur={() => saveReason(entry.run_id)}
              autoFocus
            />
          ) : (
            <p onClick={() => startEditing(entry)} style={{ cursor: 'pointer' }}>
              Reason: {entry.failure_reason || '—'} (click to edit)
            </p>
          )}

          <button onClick={() => handleRevive(entry)}>Revive</button>
        </div>
      ))}
    </div>
  )
}

export default Graveyard
