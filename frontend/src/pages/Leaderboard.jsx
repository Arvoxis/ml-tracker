import { useState } from 'react'
import { Link } from 'react-router-dom'
import ExperimentPicker from '../components/ExperimentPicker'
import { getLeaderboard } from '../services/leaderboard'
import { getWeights, setWeights } from '../services/experiments'

function rankStyle(rank) {
  if (rank === 1) return { backgroundColor: '#FFD700' } // gold
  if (rank === 2) return { backgroundColor: '#C0C0C0' } // silver
  if (rank === 3) return { backgroundColor: '#CD7F32' } // bronze
  return {}
}

function Leaderboard() {
  const [experiment, setExperiment] = useState(null)
  const [runs, setRuns] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [accuracyWeight, setAccuracyWeight] = useState(0.5)
  const [speedWeight, setSpeedWeight] = useState(0.25)
  const [memoryWeight, setMemoryWeight] = useState(0.25)
  const [saveMessage, setSaveMessage] = useState('')

  const total = accuracyWeight + speedWeight + memoryWeight
  const isValid = Math.abs(total - 1.0) < 0.001

  // Load a chosen experiment's leaderboard + its current weights.
  const handleSelect = async (exp) => {
    setExperiment(exp)
    setRuns([])
    setSaveMessage('')
    setError('')
    if (!exp) return
    setLoading(true)
    try {
      const [board, weights] = await Promise.all([
        getLeaderboard(exp.id),
        getWeights(exp.id),
      ])
      setRuns(board)
      setAccuracyWeight(weights.accuracy_weight)
      setSpeedWeight(weights.speed_weight)
      setMemoryWeight(weights.memory_weight)
    } catch (err) {
      setError(err.message || 'Failed to load leaderboard')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!isValid || !experiment) return
    try {
      await setWeights(experiment.id, {
        accuracy_weight: accuracyWeight,
        speed_weight: speedWeight,
        memory_weight: memoryWeight,
      })
      // Weights changed -> scores + ranking recomputed. Refetch the board.
      setRuns(await getLeaderboard(experiment.id))
      setSaveMessage('Weights saved — leaderboard recalculated.')
    } catch (err) {
      setError(err.message || 'Failed to save weights')
    }
  }

  return (
    <div>
      <h1>Leaderboard</h1>
      <ExperimentPicker onChange={handleSelect} />

      {error && <p style={{ color: 'red' }}>{error}</p>}
      {!experiment && <p>Pick an experiment to see its leaderboard.</p>}
      {loading && <p>Loading…</p>}

      {experiment && !loading && runs.length === 0 && !error && (
        <p>No completed runs yet — leaderboard will populate once runs finish.</p>
      )}

      {runs.length > 0 && (
        <>
          <table border="1" cellPadding="8">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Run</th>
                <th>Composite Score</th>
                <th>Accuracy</th>
                <th>Speed</th>
                <th>Memory</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.run_id} style={rankStyle(run.rank)}>
                  <td>{run.rank}</td>
                  <td><Link to={`/runs/${run.run_id}`}>{run.run_name}</Link></td>
                  <td>{Number(run.composite_score).toFixed(3)}</td>
                  <td>{Number(run.accuracy_score).toFixed(3)}</td>
                  <td>{Number(run.speed_score).toFixed(3)}</td>
                  <td>{Number(run.memory_score).toFixed(3)}</td>
                </tr>
              ))}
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
        </>
      )}
    </div>
  )
}

export default Leaderboard
