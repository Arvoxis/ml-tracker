import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../services/supabaseClient'

function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const role = 'researcher' // admins are created manually by Person A — not selectable at signup
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    // Step 1: create the auth account
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password })
    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }

    // Step 2: create the matching profile row in public.users
    const userId = data.user?.id
    if (userId) {
      const { error: profileError } = await supabase
        .from('users')
        .insert([{ id: userId, name, email, role }])
      if (profileError) {
        setError(profileError.message)
        setLoading(false)
        return
      }
    }

    setLoading(false)
    navigate('/login')
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark">ML</div>
          <div>
            <div className="brand-name">Mission Control</div>
            <div className="brand-sub">Experiment Tracker</div>
          </div>
        </div>

        <p className="eyebrow mb">Get started</p>
        <h2 style={{ marginBottom: 22 }}>Create your account</h2>

        {error && <div className="banner banner-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label className="label">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada Lovelace" required />
          </div>
          <div className="field">
            <label className="label">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
          <div className="field">
            <label className="label">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }} disabled={loading}>
            {loading ? <><span className="spinner" /> Creating…</> : 'Create account'}
          </button>
        </form>

        <p className="muted" style={{ fontSize: 13.5, marginTop: 20, textAlign: 'center' }}>
          Already have an account? <Link to="/login" style={{ color: 'var(--signal)' }}>Sign in</Link>
        </p>
      </div>
    </div>
  )
}

export default Register
