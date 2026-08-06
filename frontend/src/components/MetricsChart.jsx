import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'

const AXIS = { fill: '#6a6d76', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }

function MetricsChart({ metrics }) {
  // Long format [{epoch, metric_name, metric_value}] -> wide [{epoch, accuracy, loss}].
  const epochMap = {}
  metrics.forEach((m) => {
    if (!epochMap[m.epoch]) epochMap[m.epoch] = { epoch: m.epoch }
    epochMap[m.epoch][m.metric_name] = m.metric_value
  })
  const chartData = Object.values(epochMap).sort((a, b) => a.epoch - b.epoch)

  if (chartData.length === 0) {
    return <p className="muted" style={{ fontSize: 13.5, padding: '20px 0' }}>No metrics logged yet.</p>
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
        <XAxis dataKey="epoch" tick={AXIS} stroke="rgba(255,255,255,0.12)" tickLine={false} />
        <YAxis tick={AXIS} stroke="rgba(255,255,255,0.12)" tickLine={false} />
        <Tooltip
          contentStyle={{ background: '#141519', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 10, fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}
          labelStyle={{ color: '#a2a4ab' }}
          cursor={{ stroke: 'rgba(198,242,78,0.3)' }}
        />
        <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }} />
        <Line type="monotone" dataKey="accuracy" stroke="#c6f24e" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        <Line type="monotone" dataKey="loss" stroke="#f87171" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        <Line type="monotone" dataKey="f1_score" stroke="#38bdf8" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export default MetricsChart
