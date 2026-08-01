import { useState } from 'react'
import { Link } from 'react-router-dom'
import { mockLeaderboard, mockWeights } from '../mocks/mockLeaderboard'

function rankStyle(rank) {
  if (rank === 1) return { backgroundColor: '#FFD700' } // gold
  if (rank === 2) return { backgroundColor: '#C0C0C0' } // silver
  if (rank === 3) return { backgroundColor: '#CD7F32' } // bronze
  return {}
}

function Leaderboard() {
  const [runs] = useState(
    [...mockLeaderboard].sort((a, b) => b.composite_score - a.composite_score)
  )

  const [accuracyWeight, setAccuracyWeight] = useState(mockWeights.accuracy_weight)
  const [speedWeight, setSpeedWeight] = useState(mockWeights.speed_weight)
  const [memoryWeight, setMemoryWeight] = useState(mockWeights.memory_weight)
  const [saveMessage, setSaveMessage] = useState('')

  const total = accuracyWeight + speedWeight + memoryWeight
  const isValid = Math.abs(total - 1.0) < 0.001

  const handleSave = () => {
    if (!isValid) return
    // later: PUT /experiments/{id}/weights then refetch leaderboard
    console.log('Saving weights:', { accuracyWeight, speedWeight, memoryWeight })
    setSaveMessage('Weights saved — leaderboard would recalculate here.')
  }

  if (runs.length === 0) {
    return <p>No completed runs yet — leaderboard will populate once runs finish.</p>
  }

  return (
    <div>
      <h1>Leaderboard</h1>

      <table border="1" cellPadding="8">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Run</th>
            <th>Composite Score</th>
            <th>Accuracy</th>
            <th>Speed</th>
            <th>Memory</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run, index) => {
            const rank = index + 1
            return (
              <tr key={run.run_id} style={rankStyle(rank)}>
                <td>{rank}</td>
                <td><Link to={`/runs/${run.run_id}`}>{run.run_name}</Link></td>
                <td>{run.composite_score.toFixed(3)}</td>
                <td>{run.accuracy_score.toFixed(3)}</td>
                <td>{run.speed_score.toFixed(3)}</td>
                <td>{run.memory_score.toFixed(3)}</td>
                <td>{new Date(run.calculated_at).toLocaleDateString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <h3>Metric Weights</h3>
      <div>
        <label>Accuracy: {accuracyWeight.toFixed(2)}</label><br />
        <input
          type="range" min="0" max="1" step="0.05"
          value={accuracyWeight}
          onChange={(e) => setAccuracyWeight(Number(e.target.value))}
        />
      </div>
      <div>
        <label>Speed: {speedWeight.toFixed(2)}</label><br />
        <input
          type="range" min="0" max="1" step="0.05"
          value={speedWeight}
          onChange={(e) => setSpeedWeight(Number(e.target.value))}
        />
      </div>
      <div>
        <label>Memory: {memoryWeight.toFixed(2)}</label><br />
        <input
          type="range" min="0" max="1" step="0.05"
          value={memoryWeight}
          onChange={(e) => setMemoryWeight(Number(e.target.value))}
        />
      </div>

      <p>
        Total: {total.toFixed(2)}{' '}
        {isValid ? (
          <span style={{ color: 'green' }}>✓ valid</span>
        ) : (
          <span style={{ color: 'red' }}>must sum to 1.0</span>
        )}
      </p>

      <button onClick={handleSave} disabled={!isValid}>
        Save Weights
      </button>

      {saveMessage && <p style={{ color: 'green' }}>{saveMessage}</p>}
    </div>
  )
}

export default Leaderboard