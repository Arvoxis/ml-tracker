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
import ProtectedRoute from './components/ProtectedRoute'
import ExperimentRuns from './pages/ExperimentRuns'
import { useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'

function App() {
  const { logout, token } = useAuth()
const navigate = useNavigate()

const handleLogout = () => {
  logout()
  navigate('/login')
}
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
        {token && (
  <button onClick={handleLogout}>Logout</button>
)}
        
      </nav>

      <hr />

      


<Routes>
  <Route path="/login" element={<Login />} />
  <Route path="/register" element={<Register />} />

  <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
  <Route path="/runs/:runId" element={<ProtectedRoute><RunDetail /></ProtectedRoute>} />
  <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
  <Route path="/comparison" element={<ProtectedRoute><Comparison /></ProtectedRoute>} />
  <Route path="/graveyard" element={<ProtectedRoute><Graveyard /></ProtectedRoute>} />
  <Route path="/search" element={<ProtectedRoute><NLSearch /></ProtectedRoute>} />
  <Route path="/alerts" element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
  <Route path="/experiments/:experimentId/runs" element={<ProtectedRoute><ExperimentRuns /></ProtectedRoute>} />
</Routes>
    </div>
  )
}

export default App