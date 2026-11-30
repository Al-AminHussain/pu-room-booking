import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { getCurrentProfile, useAuth } from '../lib/auth'

function AuthCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="page container">
      <div className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  )
}

export function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const err = await signIn(email.trim(), password)
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    // Read the role fresh from the profiles table (trusted source): admins
    // land on the admin dashboard, students on their dashboard.
    const freshProfile = await getCurrentProfile()
    navigate(freshProfile?.role === 'admin' ? '/office-7k2' : '/dashboard')
  }

  return (
    <AuthCard title="Log in">
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </div>
        <p style={{ fontSize: 14 }}>
          No account yet? <Link to="/register">Register as a student</Link>
        </p>
      </form>
    </AuthCard>
  )
}

export function AdminLogin() {
  const { signIn, signOut } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const err = await signIn(email.trim(), password)
    if (err) {
      setBusy(false)
      setError(err)
      return
    }
    // Verify the role from the profiles table (trusted source) before
    // granting the Admin Dashboard. A signed-in student is denied here
    // and signed out again — never let through to /office-7k2.
    const freshProfile = await getCurrentProfile()
    setBusy(false)
    if (freshProfile?.role === 'admin') {
      navigate('/office-7k2')
      return
    }
    await signOut()
    setError('This account does not have administrator access.')
  }

  return (
    <AuthCard title="Admin sign in">
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>
        Administrators only. Admin accounts are created by the project owner
        in Supabase — never through public registration.
      </p>
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        <div className="field">
          <label htmlFor="admin-email">Email</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in as admin'}
          </button>
        </div>
        <p style={{ fontSize: 14 }}>
          Student? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthCard>
  )
}

export function Register() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setBusy(true)
    const err = await signUp(email.trim(), password, fullName.trim())
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    navigate('/dashboard')
  }

  return (
    <AuthCard title="Register as a student">
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>
        New accounts are students. Admin accounts are created only by the
        project owner in the Supabase dashboard — never through this form.
      </p>
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        <div className="field">
          <label htmlFor="reg-name">Full name</label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="reg-password">Password</label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <p className="hint">At least 8 characters.</p>
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </div>
        <p style={{ fontSize: 14 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthCard>
  )
}
