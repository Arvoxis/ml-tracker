import { useEffect } from 'react'
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getProjects } from '../services/projects'

// Inline stroke icons (17px) — no icon dependency.
const I = {
  grid: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>,
  trophy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h12v4a6 6 0 0 1-12 0V4Z"/><path d="M6 6H4a2 2 0 0 0 0 4h2M18 6h2a2 2 0 0 1 0 4h-2"/><path d="M9 20h6M12 14v6"/></svg>,
  compare: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7a2 2 0 0 0 2 2h6M18 15.5v-7a2 2 0 0 0-2-2h-6"/></svg>,
  skull: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a8 8 0 0 0-5 14.3V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2.7A8 8 0 0 0 12 3Z"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/></svg>,
  bell: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 6-3 8-3 8h18s-3-2-3-8Z"/><path d="M10.5 20a2 2 0 0 0 3 0"/></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>,
}

const NAV = [
  { to: '/', label: 'Dashboard', icon: I.grid, end: true },
  { to: '/leaderboard', label: 'Leaderboard', icon: I.trophy },
  { to: '/comparison', label: 'Comparison', icon: I.compare },
  { to: '/graveyard', label: 'Graveyard', icon: I.skull },
  { to: '/alerts', label: 'Alerts', icon: I.bell },
  { to: '/search', label: 'NL Search', icon: I.search },
]

function AppShell() {
  const { token, user, logout } = useAuth()
  const navigate = useNavigate()

  // Warm the projects cache once, right after sign-in, so the Dashboard and the
  // Leaderboard/Comparison pickers render their data with no extra wait.
  useEffect(() => {
    if (token) getProjects().catch(() => {})
  }, [token])

  if (!token) return <Navigate to="/login" replace />

  const email = user?.email || 'researcher'
  const initial = email[0]?.toUpperCase() || 'R'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">ML</div>
          <div>
            <div className="brand-name">Mission Control</div>
            <div className="brand-sub">Experiment Tracker</div>
          </div>
        </div>

        <div className="nav-section">Navigate</div>
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            {item.icon}
            {item.label}
          </NavLink>
        ))}

        <div className="sidebar-foot">
          <div className="user-chip">
            <div className="avatar">{initial}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</div>
              <div className="eyebrow" style={{ fontSize: 9 }}>{user?.role || 'signed in'}</div>
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" style={{ width: '100%', marginTop: 8, justifyContent: 'center' }} onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}

export default AppShell
