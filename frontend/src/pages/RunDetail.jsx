import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { mockRuns } from '../mocks/mockRuns'
import { mockMetrics } from '../mocks/mockMetrics'
import { RUN_STATUS } from '../constants/constants'
import MetricsChart from '../components/MetricsChart'
import { useNavigate } from 'react-router-dom'
import FamilyTree from '../components/FamilyTree'
import { mockLineage } from '../mocks/mockLineage'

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
    </div>
  )
}

export default RunDetail