import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { mockRuns } from '../mocks/mockRuns'
import { mockMetrics } from '../mocks/mockMetrics'
import { RUN_STATUS } from '../constants/constants'
import MetricsChart from '../components/MetricsChart'
import { useNavigate } from 'react-router-dom'
import FamilyTree from '../components/FamilyTree'
import { mockLineage } from '../mocks/mockLineage'
import { useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { mockAnnotations } from '../mocks/mockAnnotations'

function StatusBadge({ status }) {
  const colors = {
    [RUN_STATUS.COMPLETED]: 'green',
    [RUN_STATUS.RUNNING]: 'blue',
    [RUN_STATUS.FAILED]: 'red',
    [RUN_STATUS.PENDING]: 'gray',
    [RUN_STATUS.ARCHIVED]: 'gray',
  }
  return (
    <span style={{ color: colors[status] || 'black', fontWeight: 'bold' }}>
      {status}
    </span>
  )
}

function RunDetail() {
  const { runId } = useParams()
  const run = mockRuns.find((r) => r.id === runId)
  const { user } = useAuth()

const [annotations, setAnnotations] = useState(
  mockAnnotations.filter((a) => a.run_id === runId)
)
const [newComment, setNewComment] = useState('')

// Auto-refresh every 30 seconds (per the guide's requirement)
useEffect(() => {
  const interval = setInterval(() => {
    // later: refetch GET /runs/{id}/annotations
    console.log('Auto-refreshing annotations...')
  }, 30000)

  return () => clearInterval(interval)
}, [runId])

const handleAddComment = (e) => {
  e.preventDefault()
  if (!newComment.trim()) return

  const comment = {
    id: `local-${Date.now()}`,
    run_id: runId,
    user_id: user?.id || 'me',
    username: user?.email || 'You',
    comment: newComment,
    created_at: new Date().toISOString(),
  }

  setAnnotations([...annotations, comment])
  setNewComment('')
}

const handleDeleteComment = (commentId) => {
  // later: DELETE /annotations/{id}
  setAnnotations(annotations.filter((a) => a.id !== commentId))
}

  const [metrics, setMetrics] = useState(
    mockMetrics.filter((m) => m.run_id === runId)
  )

  const [epoch, setEpoch] = useState('')
  const [metricName, setMetricName] = useState('accuracy')
  const [metricValue, setMetricValue] = useState('')
  const navigate = useNavigate()
const [showFamilyTree, setShowFamilyTree] = useState(false)

  if (!run) {
    return <p>Run not found.</p>
  }

  const handleLogMetric = (e) => {
    e.preventDefault()
    // later: POST /runs/{id}/metrics
    const newMetric = {
      id: `local-${Date.now()}`,
      run_id: runId,
      epoch: Number(epoch),
      metric_name: metricName,
      metric_value: Number(metricValue),
    }
    setMetrics([...metrics, newMetric])
    setEpoch('')
    setMetricValue('')
  }

  return (
    <div>
      <h1>{run.name}</h1>
      <p>Status: <StatusBadge status={run.status} /></p>
      {run.description && <p>{run.description}</p>}

      <h3>Parameters</h3>
      <table border="1" cellPadding="8">
        <tbody>
          {Object.entries(run.parameters).map(([key, value]) => (
            <tr key={key}>
              <td><strong>{key}</strong></td>
              <td>{String(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {run.status === RUN_STATUS.COMPLETED && (
        <p>
          Duration: {run.duration_seconds}s
          {run.memory_mb && ` · Memory: ${run.memory_mb} MB`}
        </p>
      )}
      {run.parent_run_id && (
  <div>
    <button onClick={() => setShowFamilyTree(!showFamilyTree)}>
      {showFamilyTree ? 'Hide' : 'View'} Family Tree
    </button>
    {showFamilyTree && (
      <FamilyTree lineage={mockLineage[run.id] || []} />
    )}
  </div>
)}

      <h3>Metrics</h3>
      <MetricsChart metrics={metrics} />

      <h4>Log a Metric</h4>
      <form onSubmit={handleLogMetric}>
        <input
          type="number"
          placeholder="Epoch"
          value={epoch}
          onChange={(e) => setEpoch(e.target.value)}
          required
        />
        <select value={metricName} onChange={(e) => setMetricName(e.target.value)}>
          <option value="accuracy">Accuracy</option>
          <option value="loss">Loss</option>
          <option value="f1_score">F1 Score</option>
        </select>
        <input
          type="number"
          step="0.01"
          placeholder="Value"
          value={metricValue}
          onChange={(e) => setMetricValue(e.target.value)}
          required
        />
        <button type="submit">Log Metric</button>
      </form>
      <h3>Comments</h3>
{annotations.map((a) => (
  <div key={a.id} style={{ borderBottom: '1px solid #eee', padding: '8px 0' }}>
    <strong>{a.username}</strong>{' '}
    <small>{new Date(a.created_at).toLocaleString()}</small>
    <p>{a.comment}</p>
    {a.user_id === user?.id && (
      <button onClick={() => handleDeleteComment(a.id)}>Delete</button>
    )}
  </div>
))}

<form onSubmit={handleAddComment}>
  <input
    type="text"
    placeholder="Add a comment..."
    value={newComment}
    onChange={(e) => setNewComment(e.target.value)}
  />
  <button type="submit">Post</button>
</form>
    </div>

  )
}

export default RunDetail