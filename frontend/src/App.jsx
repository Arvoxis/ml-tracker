import { Routes, Route } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import RunDetail from './pages/RunDetail'
import Leaderboard from './pages/Leaderboard'
import Comparison from './pages/Comparison'
import Graveyard from './pages/Graveyard'
import NLSearch from './pages/NLSearch'
import Alerts from './pages/Alerts'
import Login from './pages/Login'
import Register from './pages/Register'
import ExperimentRuns from './pages/ExperimentRuns'
import AppShell from './components/AppShell'

function App() {
  return (
    <Routes>
      {/* Public auth screens — no shell */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Everything else lives inside the shell and requires auth */}
      <Route element={<AppShell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/experiments/:experimentId/runs" element={<ExperimentRuns />} />
        <Route path="/runs/:runId" element={<RunDetail />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/comparison" element={<Comparison />} />
        <Route path="/graveyard" element={<Graveyard />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/search" element={<NLSearch />} />
      </Route>
    </Routes>
  )
}

export default App
