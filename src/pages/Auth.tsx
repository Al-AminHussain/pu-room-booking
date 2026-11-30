import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { getCurrentProfile, useAuth } from '../lib/auth'
import { isDisposableEmail } from '../lib/disposableEmail'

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
  const { signIn, resendConfirmation } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notConfirmed, setNotConfirmed] = useState(false)
  const [resent, setResent] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotConfirmed(false)
    setResent(false)
    setBusy(true)
    const err = await signIn(email.trim(), password)
    setBusy(false)
    if (err) {
      if (err === 'EMAIL_NOT_CONFIRMED') {
        setNotConfirmed(true)
        setError('Please confirm your email first — check your inbox for the confirmation link.')
      } else {
        setError(err)
      }
      return
    }
    // Read the role fresh from the profiles table (trusted source): admins
    // land on the admin dashboard, students on their dashboard.
    const freshProfile = await getCurrentProfile()
    navigate(freshProfile?.role === 'admin' ? '/office-7k2' : '/dashboard')
  }

  async function onResend() {
    setResendBusy(true)
    const err = await resendConfirmation(email.trim())
    setResendBusy(false)
    if (err) {
      setError(err)
      return
    }
    setResent(true)
  }

  return (
    <AuthCard title="Log in">
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        {notConfirmed && (
          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={resendBusy || resent}
              onClick={() => void onResend()}
            >
              {resendBusy ? 'Sending…' : resent ? 'Confirmation email sent' : 'Resend confirmation email'}
            </button>
            {resent && (
              <p className="hint" style={{ marginTop: 6 }} role="status">
                Confirmation email sent — check your inbox.
              </p>
            )}
          </div>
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
      // Never show the internal EMAIL_NOT_CONFIRMED marker here.
      setError(err === 'EMAIL_NOT_CONFIRMED'
        ? 'Please confirm your email first — check your inbox for the confirmation link.'
        : err)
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

/** Password strength: one point per requirement met. */
const PASSWORD_CHECKS = [
  { label: '8+ characters', test: (pw: string) => pw.length >= 8 },
  { label: 'Uppercase and lowercase', test: (pw: string) => /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
  { label: 'A number', test: (pw: string) => /\d/.test(pw) },
  { label: 'A symbol', test: (pw: string) => /[^A-Za-z0-9]/.test(pw) },
]

// Score 0–4; index 0 and 1 are both Weak so a 1-point password is not
// flattered with "Fair".
const STRENGTH_LABELS = ['Weak', 'Weak', 'Fair', 'Good', 'Strong']
const STRENGTH_COLORS = ['#c0392b', '#c0392b', '#e67e22', '#7a9e1d', '#1e7b34']

export function Register() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const strength = PASSWORD_CHECKS.reduce((n, c) => n + (c.test(password) ? 1 : 0), 0)
  // Anti-spam cooldown: after ANY submit attempt the button stays disabled
  // for 30 seconds. One timer per submit; typing never resets it.
  const [cooldown, setCooldown] = useState(0)
  const cooldownLeft = useRef(0)
  const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => {
      if (cooldownTimer.current) clearInterval(cooldownTimer.current)
    }
  }, [])

  function startCooldown() {
    if (cooldownTimer.current) return
    cooldownLeft.current = 30
    setCooldown(30)
    cooldownTimer.current = setInterval(() => {
      cooldownLeft.current -= 1
      setCooldown(cooldownLeft.current)
      if (cooldownLeft.current <= 0 && cooldownTimer.current) {
        clearInterval(cooldownTimer.current)
        cooldownTimer.current = null
      }
    }, 1000)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    startCooldown()
    setError(null)
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (isDisposableEmail(email.trim())) {
      setError('Temporary email addresses are not allowed. Please use a permanent email address.')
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
          {password.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', gap: 4 }} aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    style={{
                      flex: 1,
                      height: 6,
                      borderRadius: 3,
                      background: i < strength ? STRENGTH_COLORS[strength] : 'var(--border, #e0e0e0)',
                    }}
                  />
                ))}
              </div>
              <p className="hint" style={{ marginTop: 6 }}>
                Password strength: <strong>{STRENGTH_LABELS[strength]}</strong>
              </p>
              <p className="hint" style={{ marginTop: 2 }}>
                {PASSWORD_CHECKS.map((c, i) => (
                  <span key={c.label}>
                    {i > 0 && ' · '}
                    <span style={c.test(password) ? undefined : { color: 'var(--muted)' }}>
                      {c.test(password) ? '✓ ' : ''}
                      {c.label}
                    </span>
                  </span>
                ))}
              </p>
            </div>
          )}
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy || cooldown > 0}>
            {busy ? 'Creating account…' : cooldown > 0 ? `Wait ${cooldown}s…` : 'Create account'}
          </button>
        </div>
        <p style={{ fontSize: 14 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthCard>
  )
}
