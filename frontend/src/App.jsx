import { Routes, Route, Link } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import RunDetail from './pages/RunDetail'
import Leaderboard from './pages/Leaderboard'
import Comparison from './pages/Comparison'
import Graveyard from './pages/Graveyard'
import NLSearch from './pages/NLSearch'
import Alerts from './pages/Alerts'
import Login from './pages/Login'
import Register from './pages/Register'

function App() {
  return (
    <div>
      <nav>
        <Link to="/">Dashboard</Link> |{' '}
        <Link to="/runs/1">Run Detail</Link> |{' '}
        <Link to="/leaderboard">Leaderboard</Link> |{' '}
        <Link to="/comparison">Comparison</Link> |{' '}
        <Link to="/graveyard">Graveyard</Link> |{' '}
        <Link to="/search">NL Search</Link> |{' '}
        <Link to="/alerts">Alerts</Link> |{' '}
        <Link to="/register">Register</Link> |{' '}
        <Link to="/login">Login</Link>
        
      </nav>

      <hr />

      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/runs/:runId" element={<RunDetail />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/comparison" element={<Comparison />} />
        <Route path="/graveyard" element={<Graveyard />} />
        <Route path="/search" element={<NLSearch />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Routes>
    </div>
  )
}

export default App