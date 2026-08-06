import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { RUN_STATUS } from '../constants/constants'
import MetricsChart from '../components/MetricsChart'
import FamilyTree from '../components/FamilyTree'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { getRun, getLineage, logMetric } from '../services/runs'
import { getAnnotations, addAnnotation, deleteAnnotation } from '../services/annotations'

// Backend returns metric_history as [{metric_name, points:[{epoch,value}]}].
// MetricsChart wants flat long format [{epoch, metric_name, metric_value}].
function flattenMetrics(metricHistory = []) {
  return metricHistory.flatMap((m) =>
    (m.points || []).map((p) => ({ epoch: p.epoch, metric_name: m.metric_name, metric_value: p.value }))
  )
}

// Lineage comes back nested { root:{run_id,name,status,children} }.
// FamilyTree wants a flat, depth-ordered array of {id,name,status,accuracy}.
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
    } catch { /* non-critical */ }
  }

  useEffect(() => {
    setLoading(true); setError('')
    loadRun(); loadAnnotations()
  }, [runId])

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
      } catch { setLineage([]) }
    }
  }

  const handleLogMetric = async (e) => {
    e.preventDefault()
    try {
      await logMetric(runId, { epoch: Number(epoch), metric_name: metricName, metric_value: Number(metricValue) })
      setEpoch(''); setMetricValue('')
      loadRun()
    } catch (err) { setError(err.message || 'Failed to log metric') }
  }

  const handleAddComment = async (e) => {
    e.preventDefault()
    if (!newComment.trim()) return
    try {
      await addAnnotation(runId, newComment)
      setNewComment('')
      loadAnnotations()
    } catch (err) { setError(err.message || 'Failed to add comment') }
  }

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteAnnotation(commentId)
      setAnnotations((current) => current.filter((a) => a.id !== commentId))
    } catch (err) { setError(err.message || 'Failed to delete comment') }
  }

  if (loading) return <div className="page"><div className="skeleton sk-row" style={{ height: 60, marginBottom: 16 }} /><div className="skeleton sk-row" style={{ height: 200 }} /></div>
  if (error && !run) return <div className="page"><div className="banner banner-error">{error}</div></div>
  if (!run) return <div className="page"><p className="muted">Run not found.</p></div>

  const chartMetrics = flattenMetrics(run.metric_history)
  const completed = run.status === RUN_STATUS.COMPLETED

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">Run detail</p>
        <div className="row wrap" style={{ gap: 14, alignItems: 'center', marginTop: 6 }}>
          <h1 style={{ margin: 0 }}>{run.name}</h1>
          <StatusBadge status={run.status} />
          {run.is_rogue && <span className="badge badge-rogue">rogue run</span>}
        </div>
        {run.description && <p className="muted mt-sm">{run.description}</p>}
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      <div className="stat-grid mb">
        <div className="stat">
          <div className="stat-label">Composite Score</div>
          <div className="stat-value signal">{run.score?.composite_score != null ? Number(run.score.composite_score).toFixed(3) : '—'}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Duration</div>
          <div className="stat-value">{run.duration_seconds != null ? `${run.duration_seconds}s` : '—'}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Peak Memory</div>
          <div className="stat-value">{run.memory_mb != null ? `${run.memory_mb}` : '—'}<span className="faint" style={{ fontSize: 13 }}>{run.memory_mb != null ? ' MB' : ''}</span></div>
        </div>
        <div className="stat">
          <div className="stat-label">Comments</div>
          <div className="stat-value">{run.annotation_count ?? annotations.length}</div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
        <div className="card">
          <p className="eyebrow mb">Parameters</p>
          <div className="stack" style={{ gap: 9 }}>
            {Object.entries(run.parameters || {}).map(([key, value]) => (
              <div key={key} className="row-between" style={{ fontSize: 13 }}>
                <span className="muted">{key}</span>
                <span className="mono">{String(value)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <p className="eyebrow mb">Metrics over epochs</p>
          <MetricsChart metrics={chartMetrics} />
          <hr className="divider" />
          <form onSubmit={handleLogMetric} className="row wrap" style={{ gap: 8, alignItems: 'flex-end' }}>
            <div style={{ width: 90 }}>
              <label className="label">Epoch</label>
              <input type="number" placeholder="1" value={epoch} onChange={(e) => setEpoch(e.target.value)} required />
            </div>
            <div style={{ width: 140 }}>
              <label className="label">Metric</label>
              <select value={metricName} onChange={(e) => setMetricName(e.target.value)}>
                <option value="accuracy">accuracy</option>
                <option value="loss">loss</option>
                <option value="f1_score">f1_score</option>
              </select>
            </div>
            <div style={{ width: 110 }}>
              <label className="label">Value</label>
              <input type="number" step="0.01" placeholder="0.90" value={metricValue} onChange={(e) => setMetricValue(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-ghost">Log</button>
          </form>
        </div>
      </div>

      {run.parent_run_id && (
        <div className="card mt-lg">
          <div className="row-between mb">
            <p className="eyebrow">Lineage</p>
            <button className="btn btn-ghost btn-sm" onClick={handleToggleFamilyTree}>{showFamilyTree ? 'Hide' : 'View'} family tree</button>
          </div>
          {showFamilyTree && <FamilyTree lineage={lineage} />}
        </div>
      )}

      <div className="card mt-lg">
        <p className="eyebrow mb">Comments</p>
        <div className="stack">
          {annotations.length === 0 && <p className="muted" style={{ fontSize: 13.5 }}>No comments yet.</p>}
          {annotations.map((a) => (
            <div key={a.id} className="row" style={{ gap: 12, alignItems: 'flex-start', paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
              <div className="avatar" style={{ marginTop: 2 }}>{(a.user_name || 'U')[0].toUpperCase()}</div>
              <div className="grow">
                <div className="row" style={{ gap: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{a.user_name || 'Someone'}</span>
                  <span className="mono faint" style={{ fontSize: 11 }}>{new Date(a.created_at).toLocaleString()}</span>
                </div>
                <p style={{ fontSize: 14, marginTop: 3 }}>{a.comment}</p>
              </div>
              {a.user_id === user?.id && <button className="btn btn-ghost btn-sm" onClick={() => handleDeleteComment(a.id)}>Delete</button>}
            </div>
          ))}
        </div>
        <form onSubmit={handleAddComment} className="row mt" style={{ gap: 8 }}>
          <input className="grow" type="text" placeholder="Add a comment…" value={newComment} onChange={(e) => setNewComment(e.target.value)} />
          <button type="submit" className="btn btn-primary">Post</button>
        </form>
      </div>
    </div>
  )
}

export default RunDetail
