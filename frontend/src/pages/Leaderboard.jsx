import { useState } from 'react'
import { Link } from 'react-router-dom'
import ExperimentPicker from '../components/ExperimentPicker'
import { getLeaderboard } from '../services/leaderboard'
import { getWeights, setWeights } from '../services/experiments'

const MEDAL = { 1: '#FFD700', 2: '#C0C0C0', 3: '#CD7F32' }

function Rank({ n }) {
  const color = MEDAL[n]
  return (
    <span
      className="mono"
      style={{
        display: 'inline-grid', placeItems: 'center', width: 26, height: 26, borderRadius: 8,
        fontSize: 12, fontWeight: 700,
        color: color ? '#0a0b0d' : 'var(--text-dim)',
        background: color || 'var(--surface-2)',
        boxShadow: color ? `0 0 14px ${color}55` : 'none',
      }}
    >
      {n}
    </span>
  )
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

  const handleSelect = async (exp) => {
    setExperiment(exp); setRuns([]); setSaveMessage(''); setError('')
    if (!exp) return
    setLoading(true)
    try {
      const [board, weights] = await Promise.all([getLeaderboard(exp.id), getWeights(exp.id)])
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
      await setWeights(experiment.id, { accuracy_weight: accuracyWeight, speed_weight: speedWeight, memory_weight: memoryWeight })
      setRuns(await getLeaderboard(experiment.id))
      setSaveMessage('Weights saved — leaderboard recalculated.')
    } catch (err) {
      setError(err.message || 'Failed to save weights')
    }
  }

  const Slider = ({ label, value, set }) => (
    <div>
      <div className="row-between" style={{ marginBottom: 6 }}>
        <span className="label" style={{ margin: 0 }}>{label}</span>
        <span className="mono" style={{ fontSize: 13, color: 'var(--signal)' }}>{value.toFixed(2)}</span>
      </div>
      <input type="range" min="0" max="1" step="0.05" value={value} onChange={(e) => set(Number(e.target.value))} style={{ width: '100%' }} />
    </div>
  )

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">Rankings</p>
        <h1>Leaderboard</h1>
      </div>

      <ExperimentPicker onChange={handleSelect} />

      {error && <div className="banner banner-error">{error}</div>}
      {!experiment && !error && (
        <div className="card empty"><div className="empty-mark">🏆</div><h3>Pick an experiment</h3><p className="muted">Select a project and experiment above to see its ranked runs.</p></div>
      )}
      {loading && <div className="loading-line"><span className="spinner" /> Loading leaderboard…</div>}

      {experiment && !loading && runs.length === 0 && !error && (
        <div className="card empty"><div className="empty-mark">◷</div><h3>No completed runs yet</h3><p className="muted">The leaderboard populates once runs finish scoring.</p></div>
      )}

      {runs.length > 0 && (
        <div className="grid" style={{ gridTemplateColumns: '1fr', gap: 22 }}>
          <div className="table-wrap reveal">
            <table className="data">
              <thead>
                <tr><th>Rank</th><th>Run</th><th>Composite</th><th>Accuracy</th><th>Speed</th><th>Memory</th></tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.run_id}>
                    <td><Rank n={run.rank} /></td>
                    <td><Link to={`/runs/${run.run_id}`} style={{ fontWeight: 600 }}>{run.run_name}</Link></td>
                    <td className="num" style={{ color: 'var(--signal)', fontSize: 15 }}>{Number(run.composite_score).toFixed(3)}</td>
                    <td className="num muted">{Number(run.accuracy_score).toFixed(3)}</td>
                    <td className="num muted">{Number(run.speed_score).toFixed(3)}</td>
                    <td className="num muted">{Number(run.memory_score).toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card reveal">
            <div className="row-between mb">
              <div>
                <p className="eyebrow">Scoring</p>
                <h3 style={{ marginTop: 4 }}>Metric Weights</h3>
              </div>
              <span className="mono" style={{ fontSize: 12, color: isValid ? 'var(--ok)' : 'var(--danger)' }}>
                Σ {total.toFixed(2)} {isValid ? '✓' : '· must equal 1.00'}
              </span>
            </div>
            <div className="grid grid-3">
              <Slider label="Accuracy" value={accuracyWeight} set={setAccuracyWeight} />
              <Slider label="Speed" value={speedWeight} set={setSpeedWeight} />
              <Slider label="Memory" value={memoryWeight} set={setMemoryWeight} />
            </div>
            <div className="row mt-lg" style={{ gap: 12 }}>
              <button className="btn btn-primary" onClick={handleSave} disabled={!isValid}>Save & Recalculate</button>
              {saveMessage && <span className="mono" style={{ fontSize: 12.5, color: 'var(--ok)' }}>{saveMessage}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Leaderboard
