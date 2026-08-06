import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import Modal from '../components/Modal'
import { StatusBadge } from '../components/StatusBadge'
import { getRuns, checkDna, createRun } from '../services/runs'

function ExperimentRuns() {
  const { experimentId } = useParams()
  const [runs, setRuns] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [isRunModalOpen, setIsRunModalOpen] = useState(false)
  const [runName, setRunName] = useState('')
  const [paramRows, setParamRows] = useState([{ key: '', value: '' }])

  const [isDnaWarningOpen, setIsDnaWarningOpen] = useState(false)
  const [duplicateRun, setDuplicateRun] = useState(null)

  const loadRuns = async () => {
    setLoading(true)
    setError('')
    try {
      setRuns(await getRuns(experimentId))
    } catch (err) {
      setError(err.message || 'Failed to load runs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRuns()
  }, [experimentId])

  const addParamRow = () => setParamRows([...paramRows, { key: '', value: '' }])
  const removeParamRow = (index) => setParamRows(paramRows.filter((_, i) => i !== index))
  const updateParamRow = (index, field, newValue) => {
    const updated = [...paramRows]
    updated[index][field] = newValue
    setParamRows(updated)
  }

  const buildParametersObject = () => {
    const obj = {}
    paramRows.forEach((row) => {
      if (row.key.trim() !== '') {
        const rawValue = row.value.trim()
        const numericValue = Number(rawValue)
        obj[row.key.trim()] = rawValue !== '' && !isNaN(numericValue) ? numericValue : rawValue
      }
    })
    return obj
  }

  const handleSubmitRun = async (e) => {
    e.preventDefault()
    const parameters = buildParametersObject()
    try {
      const dna = await checkDna(experimentId, parameters)
      if (dna.duplicate) {
        setDuplicateRun(dna.original_run)
        setIsDnaWarningOpen(true)
        return
      }
      await doCreateRun(parameters)
    } catch (err) {
      setError(err.message || 'Failed to check parameters')
    }
  }

  const doCreateRun = async (parameters) => {
    try {
      await createRun({ experiment_id: experimentId, name: runName, parameters })
      setIsRunModalOpen(false); setIsDnaWarningOpen(false)
      setRunName(''); setParamRows([{ key: '', value: '' }])
      loadRuns()
    } catch (err) {
      setError(err.message || 'Failed to create run')
    }
  }

  const handleConfirmDuplicate = () => doCreateRun(buildParametersObject())

  return (
    <div className="page">
      <div className="page-head head-row">
        <div>
          <p className="eyebrow">Experiment · Runs</p>
          <h1>Run Log</h1>
        </div>
        <div className="page-actions">
          <Link to="/leaderboard" className="btn btn-ghost">Leaderboard</Link>
          <button className="btn btn-primary" onClick={() => setIsRunModalOpen(true)}>+ Log New Run</button>
        </div>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {loading ? (
        <div>{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton sk-row" />)}</div>
      ) : runs.length === 0 ? (
        <div className="card empty">
          <div className="empty-mark">▤</div>
          <h3>No runs yet</h3>
          <p className="muted">Log a run to start tracking metrics and scores.</p>
          <button className="btn btn-primary mt" onClick={() => setIsRunModalOpen(true)}>+ Log New Run</button>
        </div>
      ) : (
        <div className="table-wrap reveal">
          <table className="data">
            <thead>
              <tr>
                <th>Run</th><th>Status</th><th>Learning Rate</th><th>Batch Size</th><th>Duration</th><th>Score</th><th></th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>
                    <div className="row" style={{ gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{run.name}</span>
                      {run.is_rogue && <span className="badge badge-rogue">rogue</span>}
                    </div>
                  </td>
                  <td><StatusBadge status={run.status} /></td>
                  <td className="num">{run.parameters?.learning_rate ?? '—'}</td>
                  <td className="num">{run.parameters?.batch_size ?? '—'}</td>
                  <td className="num">{run.duration_seconds != null ? `${run.duration_seconds}s` : '—'}</td>
                  <td className="num" style={{ color: run.composite_score != null ? 'var(--signal)' : 'var(--text-faint)' }}>
                    {run.composite_score != null ? Number(run.composite_score).toFixed(3) : '—'}
                  </td>
                  <td><Link to={`/runs/${run.id}`} className="btn btn-ghost btn-sm">View →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Log New Run */}
      <Modal isOpen={isRunModalOpen} onClose={() => setIsRunModalOpen(false)} title="Log New Run">
        <form onSubmit={handleSubmitRun}>
          <div className="field">
            <label className="label">Run Name</label>
            <input type="text" value={runName} onChange={(e) => setRunName(e.target.value)} placeholder="sgd lr=0.01" required />
          </div>

          <label className="label">Parameters</label>
          {paramRows.map((row, index) => (
            <div key={index} className="row" style={{ gap: 8, marginBottom: 8 }}>
              <input type="text" placeholder="key" value={row.key} onChange={(e) => updateParamRow(index, 'key', e.target.value)} />
              <input type="text" placeholder="value" value={row.value} onChange={(e) => updateParamRow(index, 'value', e.target.value)} />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeParamRow(index)}>✕</button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={addParamRow}>+ Add Parameter</button>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 18 }}>Create Run</button>
        </form>
      </Modal>

      {/* DNA duplicate warning */}
      <Modal isOpen={isDnaWarningOpen} onClose={() => setIsDnaWarningOpen(false)} title="Duplicate Parameters">
        {duplicateRun && (
          <div>
            <div className="banner banner-error" style={{ background: 'var(--warn-bg)', color: 'var(--warn)', border: '1px solid rgba(251,191,36,.3)' }}>
              A run with these exact parameters already exists.
            </div>
            <div className="stack" style={{ fontSize: 13.5 }}>
              <div className="row-between"><span className="muted">Run id</span><Link to={`/runs/${duplicateRun.id}`} className="mono" style={{ color: 'var(--signal)' }}>{String(duplicateRun.id).slice(0, 8)}</Link></div>
              <div className="row-between"><span className="muted">Created</span><span className="mono">{duplicateRun.created_at ? new Date(duplicateRun.created_at).toLocaleString() : '—'}</span></div>
              {duplicateRun.composite_score != null && (
                <div className="row-between"><span className="muted">Composite score</span><span className="mono" style={{ color: 'var(--signal)' }}>{Number(duplicateRun.composite_score).toFixed(3)}</span></div>
              )}
            </div>
            <div className="row mt-lg" style={{ gap: 10 }}>
              <button className="btn btn-primary grow" style={{ justifyContent: 'center' }} onClick={handleConfirmDuplicate}>Create Anyway</button>
              <button className="btn btn-ghost grow" style={{ justifyContent: 'center' }} onClick={() => setIsDnaWarningOpen(false)}>Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default ExperimentRuns
