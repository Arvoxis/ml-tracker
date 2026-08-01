import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'

function MetricsChart({ metrics }) {
  // Transform long-format metrics [{epoch, metric_name, metric_value}, ...]
  // into wide format [{epoch, accuracy, loss}, ...] which Recharts needs.
  const epochMap = {}

  metrics.forEach((m) => {
    if (!epochMap[m.epoch]) {
      epochMap[m.epoch] = { epoch: m.epoch }
    }
    epochMap[m.epoch][m.metric_name] = m.metric_value
  })

  const chartData = Object.values(epochMap).sort((a, b) => a.epoch - b.epoch)

  if (chartData.length === 0) {
    return <p>No metrics logged yet.</p>
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="epoch" label={{ value: 'Epoch', position: 'insideBottom', offset: -5 }} />
        <YAxis />
        <Tooltip />
        <Legend />
        <Line type="monotone" dataKey="accuracy" stroke="#22c55e" />
        <Line type="monotone" dataKey="loss" stroke="#ef4444" />
      </LineChart>
    </ResponsiveContainer>
  )
}

export default MetricsChart