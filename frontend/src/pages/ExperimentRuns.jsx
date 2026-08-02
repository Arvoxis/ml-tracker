import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { mockRuns } from '../mocks/mockRuns'
import { RUN_STATUS } from '../constants/constants'
import Modal from '../components/Modal'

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
  const [runs] = useState(mockRuns) // later: replace with real API call filtered by experimentId

  // Run creation modal state
  const [isRunModalOpen, setIsRunModalOpen] = useState(false)
  const [runName, setRunName] = useState('')
  const [runDescription, setRunDescription] = useState('')
  const [paramRows, setParamRows] = useState([{ key: '', value: '' }])

  // DNA duplicate warning modal state
  const [isDnaWarningOpen, setIsDnaWarningOpen] = useState(false)
  const [duplicateRun, setDuplicateRun] = useState(null)

  const addParamRow = () => {
    setParamRows([...paramRows, { key: '', value: '' }])
  }

  const removeParamRow = (index) => {
    setParamRows(paramRows.filter((_, i) => i !== index))
  }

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
      // If it looks like a valid number, store it as a number; otherwise keep as string
      obj[row.key.trim()] = rawValue !== '' && !isNaN(numericValue) ? numericValue : rawValue
    }
  })
  return obj
}

  const checkForDuplicate = (parameters) => {
    // Mock DNA check: compare stringified parameters against existing mock runs.
    // Later: replace with real POST /runs/check-dna call to the backend.
    return runs.find(
      (r) => JSON.stringify(r.parameters) === JSON.stringify(parameters)
    )
  }

  const handleSubmitRun = (e) => {
    e.preventDefault()
    const parameters = buildParametersObject()
    const existing = checkForDuplicate(parameters)

    if (existing) {
      setDuplicateRun(existing)
      setIsDnaWarningOpen(true)
      return
    }

    createRun(parameters)
  }

  const createRun = (parameters) => {
    // later: POST /runs then PATCH /runs/{id}/start
    console.log('Creating run:', {
      name: runName,
      description: runDescription,
      parameters,
      experimentId,
    })
    setIsRunModalOpen(false)
    setIsDnaWarningOpen(false)
    setRunName('')
    setRunDescription('')
    setParamRows([{ key: '', value: '' }])
  }

  const handleConfirmDuplicate = () => {
    const parameters = buildParametersObject()
    createRun(parameters)
  }

  return (
    <div>
      <h1>Runs for Experiment {experimentId}</h1>
      <button onClick={() => setIsRunModalOpen(true)}>+ Log New Run</button>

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
                <td>{run.name}</td>
                <td><StatusBadge status={run.status} /></td>
                <td>{run.parameters.learning_rate}</td>
                <td>{run.parameters.batch_size}</td>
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
          <div>
            <label>Description</label>
            <input
              type="text"
              value={runDescription}
              onChange={(e) => setRunDescription(e.target.value)}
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
          <button type="button" onClick={addParamRow}>
            + Add Parameter
          </button>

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
            <p>
              A run with these exact parameters already exists:
            </p>
            <p>
              <strong>{duplicateRun.name}</strong><br />
              Created: {new Date(duplicateRun.created_at).toLocaleDateString()}<br />
              Status: <StatusBadge status={duplicateRun.status} />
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