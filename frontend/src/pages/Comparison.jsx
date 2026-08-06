import { useState } from 'react'
import ExperimentPicker from '../components/ExperimentPicker'
import { getRuns, compareRuns } from '../services/runs'

function DiffRow({ label, valueA, valueB, differs, higherIsBetter }) {
  let colorA = 'var(--text)'
  let colorB = 'var(--text)'
  const numA = Number(valueA)
  const numB = Number(valueB)

  if (differs && !isNaN(numA) && !isNaN(numB) && numA !== numB) {
    const aIsBetter = higherIsBetter ? numA > numB : numA < numB
    colorA = aIsBetter ? 'var(--ok)' : 'var(--danger)'
    colorB = aIsBetter ? 'var(--danger)' : 'var(--ok)'
  }

  return (
    <tr>
      <td className="muted">{label}</td>
      <td className="num" style={{ color: colorA, fontWeight: 600 }}>{valueA ?? '—'}</td>
      <td className="num" style={{ color: colorB, fontWeight: 600 }}>{valueB ?? '—'}</td>
    </tr>
  )
}

function Comparison() {
  const [runs, setRuns] = useState([])
  const [runAId, setRunAId] = useState('')
  const [runBId, setRunBId] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const handleSelectExperiment = async (exp) => {
    setRuns([]); setRunAId(''); setRunBId(''); setResult(null); setError('')
    if (!exp) return
    try {
      setRuns(await getRuns(exp.id))
    } catch (err) {
      setError(err.message || 'Failed to load runs')
    }
  }

  const handleCompare = async () => {
    if (!runAId || !runBId) return
    setError('')
    try {
      setResult(await compareRuns(runAId, runBId))
    } catch (err) {
      setError(err.message || 'Failed to compare runs')
    }
  }

  const runA = runs.find((r) => r.id === runAId)
  const runB = runs.find((r) => r.id === runBId)
  const scoreA = runA?.composite_score
  const scoreB = runB?.composite_score

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">Head to head</p>
        <h1>Run Comparison</h1>
      </div>

      <ExperimentPicker onChange={handleSelectExperiment} />
      {error && <div className="banner banner-error">{error}</div>}

      {runs.length > 0 && (
        <div className="card reveal mb">
          <div className="row wrap" style={{ gap: 12, alignItems: 'flex-end' }}>
            <div className="grow" style={{ minWidth: 180 }}>
              <label className="label">Run A</label>
              <select value={runAId} onChange={(e) => setRunAId(e.target.value)}>
                <option value="">Select Run A</option>
                {runs.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div className="mono faint" style={{ paddingBottom: 10 }}>vs</div>
            <div className="grow" style={{ minWidth: 180 }}>
              <label className="label">Run B</label>
              <select value={runBId} onChange={(e) => setRunBId(e.target.value)}>
                <option value="">Select Run B</option>
                {runs.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <button className="btn btn-primary" onClick={handleCompare} disabled={!runAId || !runBId}>Compare</button>
          </div>
        </div>
      )}

      {result && runA && runB && (
        <div className="reveal">
          {scoreA != null && scoreB != null && (
            <div className="banner" style={{ background: 'var(--signal-bg)', color: 'var(--signal)', border: '1px solid rgba(198,242,78,.25)' }}>
              {scoreA === scoreB ? 'Both runs have the same composite score.' : `${scoreA > scoreB ? runA.name : runB.name} wins on composite score.`}
            </div>
          )}

          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Field</th><th>{runA.name}</th><th>{runB.name}</th></tr>
              </thead>
              <tbody>
                <DiffRow label="Composite Score" valueA={scoreA != null ? Number(scoreA).toFixed(3) : null} valueB={scoreB != null ? Number(scoreB).toFixed(3) : null} differs={scoreA !== scoreB} higherIsBetter />
                <tr><td colSpan="3" className="eyebrow" style={{ paddingTop: 16 }}>Parameters</td></tr>
                {result.parameters.map((p) => (
                  <DiffRow key={p.key} label={p.key} valueA={p.a} valueB={p.b} differs={p.differs} higherIsBetter={false} />
                ))}
                <tr><td colSpan="3" className="eyebrow" style={{ paddingTop: 16 }}>Metrics (latest)</td></tr>
                {result.metrics.map((m) => (
                  <DiffRow key={m.key} label={m.key} valueA={m.a} valueB={m.b} differs={m.differs} higherIsBetter={m.key !== 'loss'} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default Comparison
