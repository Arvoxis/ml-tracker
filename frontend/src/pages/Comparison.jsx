import { useState } from 'react'
import ExperimentPicker from '../components/ExperimentPicker'
import { getRuns, compareRuns } from '../services/runs'

function DiffRow({ label, valueA, valueB, differs, higherIsBetter }) {
  let colorA = 'black'
  let colorB = 'black'
  const numA = Number(valueA)
  const numB = Number(valueB)

  if (differs && !isNaN(numA) && !isNaN(numB) && numA !== numB) {
    const aIsBetter = higherIsBetter ? numA > numB : numA < numB
    colorA = aIsBetter ? 'green' : 'red'
    colorB = aIsBetter ? 'red' : 'green'
  }

  return (
    <tr>
      <td><strong>{label}</strong></td>
      <td style={{ color: colorA, fontWeight: 'bold' }}>{valueA ?? '—'}</td>
      <td style={{ color: colorB, fontWeight: 'bold' }}>{valueB ?? '—'}</td>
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
    setRuns([])
    setRunAId('')
    setRunBId('')
    setResult(null)
    setError('')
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
    <div>
      <h1>Run Comparison</h1>

      <ExperimentPicker onChange={handleSelectExperiment} />

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {runs.length > 0 && (
        <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
          <select value={runAId} onChange={(e) => setRunAId(e.target.value)}>
            <option value="">Select Run A</option>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>

          <select value={runBId} onChange={(e) => setRunBId(e.target.value)}>
            <option value="">Select Run B</option>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>

          <button onClick={handleCompare} disabled={!runAId || !runBId}>
            Compare
          </button>
        </div>
      )}

      {result && runA && runB && (
        <div>
          {scoreA != null && scoreB != null && (
            <p>
              {scoreA === scoreB
                ? 'Both runs have the same composite score.'
                : `${scoreA > scoreB ? runA.name : runB.name} has the higher composite score overall.`}
            </p>
          )}

          <table border="1" cellPadding="8" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>Field</th>
                <th>{runA.name}</th>
                <th>{runB.name}</th>
              </tr>
            </thead>
            <tbody>
              <DiffRow
                label="Composite Score"
                valueA={scoreA != null ? Number(scoreA).toFixed(3) : null}
                valueB={scoreB != null ? Number(scoreB).toFixed(3) : null}
                differs={scoreA !== scoreB}
                higherIsBetter
              />

              <tr><td colSpan="3"><strong>Parameters</strong></td></tr>
              {result.parameters.map((p) => (
                <DiffRow
                  key={p.key}
                  label={p.key}
                  valueA={p.a}
                  valueB={p.b}
                  differs={p.differs}
                  higherIsBetter={false}
                />
              ))}

              <tr><td colSpan="3"><strong>Metrics (latest)</strong></td></tr>
              {result.metrics.map((m) => (
                <DiffRow
                  key={m.key}
                  label={m.key}
                  valueA={m.a}
                  valueB={m.b}
                  differs={m.differs}
                  higherIsBetter={m.key !== 'loss'}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default Comparison
