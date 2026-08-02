import { useParams, Link } from 'react-router-dom'
import { mockRuns } from '../mocks/mockRuns'
import { RUN_STATUS } from '../constants/constants'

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
  const runs = mockRuns // later: replace with real API call filtered by experimentId

  return (
    <div>
      <h1>Runs for Experiment {experimentId}</h1>
      <button>+ Log New Run</button>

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
    </div>
  )
}

export default ExperimentRuns