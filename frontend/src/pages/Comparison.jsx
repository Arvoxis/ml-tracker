import { useState } from 'react'
import { mockRuns } from '../mocks/mockRuns'
import { mockMetrics } from '../mocks/mockMetrics'
import { mockLeaderboard } from '../mocks/mockLeaderboard'

function getLatestMetrics(runId) {
  const runMetrics = mockMetrics.filter((m) => m.run_id === runId)
  const latestByName = {}
  runMetrics.forEach((m) => {
    if (!latestByName[m.metric_name] || m.epoch > latestByName[m.metric_name].epoch) {
      latestByName[m.metric_name] = m
    }
  })
  return latestByName
}

function getScore(runId) {
  const entry = mockLeaderboard.find((l) => l.run_id === runId)
  return entry ? entry.composite_score : null
}

function DiffCell({ label, valueA, valueB, higherIsBetter = true }) {
  let colorA = 'black'
  let colorB = 'black'

  const numA = Number(valueA)
  const numB = Number(valueB)

  if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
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
  const [runAId, setRunAId] = useState('')
  const [runBId, setRunBId] = useState('')
  const [compared, setCompared] = useState(false)

  const runA = mockRuns.find((r) => r.id === runAId)
  const runB = mockRuns.find((r) => r.id === runBId)

  const handleCompare = () => {
    if (runAId && runBId) setCompared(true)
  }

  const allParamKeys = runA && runB
    ? [...new Set([...Object.keys(runA.parameters), ...Object.keys(runB.parameters)])]
    : []

  const metricsA = runA ? getLatestMetrics(runA.id) : {}
  const metricsB = runB ? getLatestMetrics(runB.id) : {}
  const allMetricNames = [...new Set([...Object.keys(metricsA), ...Object.keys(metricsB)])]

  const scoreA = runA ? getScore(runA.id) : null
  const scoreB = runB ? getScore(runB.id) : null

  return (
    <div>
      <h1>Run Comparison</h1>

      <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
        <select value={runAId} onChange={(e) => setRunAId(e.target.value)}>
          <option value="">Select Run A</option>
          {mockRuns.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>

        <select value={runBId} onChange={(e) => setRunBId(e.target.value)}>
          <option value="">Select Run B</option>
          {mockRuns.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>

        <button onClick={handleCompare} disabled={!runAId || !runBId}>
          Compare
        </button>
      </div>

      {compared && runA && runB && (
        <div>
          {scoreA !== null && scoreB !== null && (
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
              <DiffCell label="Composite Score" valueA={scoreA?.toFixed(3)} valueB={scoreB?.toFixed(3)} />

              <tr><td colSpan="3"><strong>Parameters</strong></td></tr>
              {allParamKeys.map((key) => (
                <DiffCell
                  key={key}
                  label={key}
                  valueA={runA.parameters[key]}
                  valueB={runB.parameters[key]}
                  higherIsBetter={false}
                />
              ))}

              <tr><td colSpan="3"><strong>Metrics (latest)</strong></td></tr>
              {allMetricNames.map((name) => (
                <DiffCell
                  key={name}
                  label={name}
                  valueA={metricsA[name]?.metric_value}
                  valueB={metricsB[name]?.metric_value}
                  higherIsBetter={name !== 'loss'}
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