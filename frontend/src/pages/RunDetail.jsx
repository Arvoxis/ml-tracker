import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { RUN_STATUS } from '../constants/constants'
import MetricsChart from '../components/MetricsChart'
import FamilyTree from '../components/FamilyTree'
import { useAuth } from '../context/AuthContext'
import { getRun, getLineage, logMetric } from '../services/runs'
import { getAnnotations, addAnnotation, deleteAnnotation } from '../services/annotations'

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

// The backend returns metric_history as [{metric_name, points:[{epoch,value}]}].
// MetricsChart wants the flat long format [{epoch, metric_name, metric_value}].
function flattenMetrics(metricHistory = []) {
  return metricHistory.flatMap((m) =>
    (m.points || []).map((p) => ({
      epoch: p.epoch,
      metric_name: m.metric_name,
      metric_value: p.value,
    }))
  )
}

// Lineage comes back as a nested tree { root: {run_id, name, status, children} }.
// FamilyTree wants a flat, depth-ordered array of {id, name, status, accuracy}.
function flattenLineage(root) {
  const out = []
  const walk = (node) => {
    if (!node) return
    out.push({ id: node.run_id, name: node.name, status: node.status, accuracy: '—' })
    ;(node.children || []).forEach(walk)
  }
  walk(root)
  return out
}

function RunDetail() {
  const { runId } = useParams()
  const { user } = useAuth()

  const [run, setRun] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [annotations, setAnnotations] = useState([])
  const [newComment, setNewComment] = useState('')

  const [lineage, setLineage] = useState([])
  const [showFamilyTree, setShowFamilyTree] = useState(false)

  const [epoch, setEpoch] = useState('')
  const [metricName, setMetricName] = useState('accuracy')
  const [metricValue, setMetricValue] = useState('')

  const loadRun = async () => {
    try {
      setRun(await getRun(runId))
    } catch (err) {
      setError(err.message || 'Run not found')
    } finally {
      setLoading(false)
    }
  }

  const loadAnnotations = async () => {
    try {
      setAnnotations(await getAnnotations(runId))
    } catch {
      /* comments are non-critical; ignore load failures */
    }
  }

  useEffect(() => {
    setLoading(true)
    setError('')
    loadRun()
    loadAnnotations()
  }, [runId])

  // Auto-refresh comments every 30s (per the project guide).
  useEffect(() => {
    const interval = setInterval(loadAnnotations, 30000)
    return () => clearInterval(interval)
  }, [runId])

  const handleToggleFamilyTree = async () => {
    const next = !showFamilyTree
    setShowFamilyTree(next)
    if (next && lineage.length === 0) {
      try {
        const data = await getLineage(runId)
        setLineage(flattenLineage(data.root))
      } catch {
        setLineage([])
      }
    }
  }

  const handleLogMetric = async (e) => {
    e.preventDefault()
    try {
      await logMetric(runId, {
        epoch: Number(epoch),
        metric_name: metricName,
        metric_value: Number(metricValue),
      })
      setEpoch('')
      setMetricValue('')
      loadRun() // refetch so the chart + metric_history update
    } catch (err) {
      setError(err.message || 'Failed to log metric')
    }
  }

  const handleAddComment = async (e) => {
    e.preventDefault()
    if (!newComment.trim()) return
    try {
      await addAnnotation(runId, newComment)
      setNewComment('')
      loadAnnotations()
    } catch (err) {
      setError(err.message || 'Failed to add comment')
    }
  }

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteAnnotation(commentId)
      setAnnotations((current) => current.filter((a) => a.id !== commentId))
    } catch (err) {
      setError(err.message || 'Failed to delete comment')
    }
  }

  if (loading) return <p>Loading run…</p>
  if (error && !run) return <p style={{ color: 'red' }}>{error}</p>
  if (!run) return <p>Run not found.</p>

  const chartMetrics = flattenMetrics(run.metric_history)

  return (
    <div>
      <h1>{run.name}</h1>
      <p>
        Status: <StatusBadge status={run.status} />
        {run.is_rogue && <span style={{ color: 'purple' }}> · ⚠ rogue run</span>}
      </p>
      {run.description && <p>{run.description}</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <h3>Parameters</h3>
      <table border="1" cellPadding="8">
        <tbody>
          {Object.entries(run.parameters || {}).map(([key, value]) => (
            <tr key={key}>
              <td><strong>{key}</strong></td>
              <td>{String(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {run.status === RUN_STATUS.COMPLETED && (
        <p>
          {run.duration_seconds != null && `Duration: ${run.duration_seconds}s`}
          {run.memory_mb != null && ` · Memory: ${run.memory_mb} MB`}
          {run.score?.composite_score != null &&
            ` · Composite score: ${Number(run.score.composite_score).toFixed(3)}`}
        </p>
      )}

      {run.parent_run_id && (
        <div>
          <button onClick={handleToggleFamilyTree}>
            {showFamilyTree ? 'Hide' : 'View'} Family Tree
          </button>
          {showFamilyTree && <FamilyTree lineage={lineage} />}
        </div>
      )}

      <h3>Metrics</h3>
      <MetricsChart metrics={chartMetrics} />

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
          <strong>{a.user_name || 'Someone'}</strong>{' '}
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
