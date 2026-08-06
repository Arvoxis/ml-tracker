import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { RUN_STATUS } from '../constants/constants'
import Modal from '../components/Modal'
import { getRuns, checkDna, createRun } from '../services/runs'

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

function ExperimentRuns() {
  const { experimentId } = useParams()
  const [runs, setRuns] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Run creation modal state
  const [isRunModalOpen, setIsRunModalOpen] = useState(false)
  const [runName, setRunName] = useState('')
  const [paramRows, setParamRows] = useState([{ key: '', value: '' }])

  // DNA duplicate warning modal state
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
        obj[row.key.trim()] =
          rawValue !== '' && !isNaN(numericValue) ? numericValue : rawValue
      }
    })
    return obj
  }

  const handleSubmitRun = async (e) => {
    e.preventDefault()
    const parameters = buildParametersObject()
    try {
      // Real DNA check against the backend (the DB computes the hash).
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
      setIsRunModalOpen(false)
      setIsDnaWarningOpen(false)
      setRunName('')
      setParamRows([{ key: '', value: '' }])
      loadRuns()
    } catch (err) {
      setError(err.message || 'Failed to create run')
    }
  }

  const handleConfirmDuplicate = () => doCreateRun(buildParametersObject())

  if (loading) return <p>Loading runs…</p>

  return (
    <div>
      <h1>Runs for Experiment</h1>
      <button onClick={() => setIsRunModalOpen(true)}>+ Log New Run</button>
      {' '}<Link to={`/leaderboard`}>View Leaderboard</Link>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {runs.length === 0 ? (
        <p>No runs yet in this experiment.</p>
      ) : (
        <table border="1" cellPadding="8">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Learning Rate</th>
              <th>Batch Size</th>
              <th>Duration (s)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id}>
                <td>
                  {run.name}
                  {run.is_rogue && <span style={{ color: 'purple' }}> ⚠ rogue</span>}
                </td>
                <td><StatusBadge status={run.status} /></td>
                <td>{run.parameters?.learning_rate ?? '—'}</td>
                <td>{run.parameters?.batch_size ?? '—'}</td>
                <td>{run.duration_seconds ?? '—'}</td>
                <td><Link to={`/runs/${run.id}`}>View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Run creation modal */}
      <Modal
        isOpen={isRunModalOpen}
        onClose={() => setIsRunModalOpen(false)}
        title="Log New Run"
      >
        <form onSubmit={handleSubmitRun}>
          <div>
            <label>Run Name</label>
            <input
              type="text"
              value={runName}
              onChange={(e) => setRunName(e.target.value)}
              required
            />
          </div>

          <h4>Parameters</h4>
          {paramRows.map((row, index) => (
            <div key={index} style={{ display: 'flex', gap: '8px', marginBottom: '4px' }}>
              <input
                type="text"
                placeholder="key (e.g. learning_rate)"
                value={row.key}
                onChange={(e) => updateParamRow(index, 'key', e.target.value)}
              />
              <input
                type="text"
                placeholder="value (e.g. 0.01)"
                value={row.value}
                onChange={(e) => updateParamRow(index, 'value', e.target.value)}
              />
              <button type="button" onClick={() => removeParamRow(index)}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={addParamRow}>+ Add Parameter</button>

          <div style={{ marginTop: '16px' }}>
            <button type="submit">Create Run</button>
          </div>
        </form>
      </Modal>

      {/* DNA duplicate warning modal */}
      <Modal
        isOpen={isDnaWarningOpen}
        onClose={() => setIsDnaWarningOpen(false)}
        title="Duplicate Parameters Detected"
      >
        {duplicateRun && (
          <div>
            <p>A run with these exact parameters already exists:</p>
            <p>
              Run id: <Link to={`/runs/${duplicateRun.id}`}>{duplicateRun.id}</Link><br />
              Created: {duplicateRun.created_at
                ? new Date(duplicateRun.created_at).toLocaleString()
                : '—'}<br />
              {duplicateRun.composite_score != null &&
                `Composite score: ${Number(duplicateRun.composite_score).toFixed(3)}`}
            </p>
            <p>Do you want to create this run anyway?</p>
            <button onClick={handleConfirmDuplicate}>Confirm Anyway</button>{' '}
            <button onClick={() => setIsDnaWarningOpen(false)}>Cancel</button>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default ExperimentRuns
