import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mockGraveyard } from '../mocks/mockGraveyard'
import { timeAgo } from '../utils/timeAgo'

function Graveyard() {
  const [graveyardRuns, setGraveyardRuns] = useState(mockGraveyard)
  const [editingId, setEditingId] = useState(null)
  const [editedReason, setEditedReason] = useState('')
  const [reviveMessage, setReviveMessage] = useState(null)
  const navigate = useNavigate()

  const startEditing = (entry) => {
    setEditingId(entry.id)
    setEditedReason(entry.failure_reason)
  }

  const saveReason = (id) => {
    // later: PATCH the failure reason via API
    setGraveyardRuns(
      graveyardRuns.map((g) =>
        g.id === id ? { ...g, failure_reason: editedReason } : g
      )
    )
    setEditingId(null)
  }

  const handleRevive = (entry) => {
    // later: POST /graveyard/{run_id}/revive, get back new run id
    const fakeNewRunId = `revived-${Date.now()}`
    console.log('Reviving run:', entry.run_id, '-> new run:', fakeNewRunId)

    setGraveyardRuns(graveyardRuns.filter((g) => g.id !== entry.id))
    setReviveMessage({ originalName: entry.run_name, newRunId: fakeNewRunId })
  }

  if (graveyardRuns.length === 0 && !reviveMessage) {
    return (
      <div>
        <h1>Graveyard</h1>
        <p>No failed runs — nothing here yet.</p>
      </div>
    )
  }

  return (
    <div>
      <h1>Graveyard</h1>

      {reviveMessage && (
        <div style={{ background: '#e6ffe6', padding: '12px', marginBottom: '12px' }}>
          "{reviveMessage.originalName}" was revived successfully.{' '}
          <a onClick={() => navigate(`/runs/${reviveMessage.newRunId}`)} style={{ cursor: 'pointer', color: 'blue' }}>
            View new run
          </a>
        </div>
      )}

      {graveyardRuns.map((entry) => (
        <div key={entry.id} style={{ border: '1px solid #ccc', padding: '12px', margin: '8px 0' }}>
          <strong>{entry.run_name}</strong>
          <p>
            Archived: {new Date(entry.archived_at).toLocaleDateString()}
            {' · '}
            {timeAgo(entry.archived_at)}
          </p>

          {editingId === entry.id ? (
            <input
              type="text"
              value={editedReason}
              onChange={(e) => setEditedReason(e.target.value)}
              onBlur={() => saveReason(entry.id)}
              autoFocus
            />
          ) : (
            <p onClick={() => startEditing(entry)} style={{ cursor: 'pointer' }}>
              Reason: {entry.failure_reason} (click to edit)
            </p>
          )}

          <button onClick={() => handleRevive(entry)}>Revive</button>
        </div>
      ))}
    </div>
  )
}

export default Graveyard