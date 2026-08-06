import { Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import AppShell from './components/AppShell'

// Code-split every page into its own chunk. The initial download only pulls the
// shell + the page you land on; heavy deps (e.g. the chart library on RunDetail)
// load on demand. Big win for first paint on a slow connection.
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const ExperimentRuns = lazy(() => import('./pages/ExperimentRuns'))
const RunDetail = lazy(() => import('./pages/RunDetail'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Comparison = lazy(() => import('./pages/Comparison'))
const Graveyard = lazy(() => import('./pages/Graveyard'))
const Alerts = lazy(() => import('./pages/Alerts'))
const NLSearch = lazy(() => import('./pages/NLSearch'))

function PageFallback() {
  return (
    <div className="page">
      <div className="loading-line"><span className="spinner" /> Loading…</div>
    </div>
  )
}

function App() {
  return (
    <Suspense fallback={<PageFallback />}>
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
    </Suspense>
  )
}

export default App
