import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import {
  AuthCard,
  PASSWORD_CHECKS,
  STRENGTH_COLORS,
  STRENGTH_LABELS,
} from './Auth'

export function ResetPassword() {
  const { updatePassword, signOut } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'checking' | 'ready' | 'invalid'>('checking')
  const [email, setEmail] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const strength = PASSWORD_CHECKS.reduce((n, c) => n + (c.test(password) ? 1 : 0), 0)

  // The recovery link brings the user back with a session (type=recovery
  // in the URL hash). The password form is shown only for a real recovery
  // landing — a signed-in user visiting this page directly gets the
  // invalid state, never the form.
  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null
    const isRecoveryLanding = window.location.hash.includes('type=recovery')

    function showForm(session: { user: { email?: string } } | null) {
      if (!alive || !session) return
      if (timer) clearTimeout(timer)
      if (session.user.email) setEmail(session.user.email)
      setStatus('ready')
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return
      if (event === 'PASSWORD_RECOVERY' && session) {
        showForm(session)
      }
    })

    if (!isRecoveryLanding) {
      // Not a recovery landing: refuse immediately, even if a session
      // exists. No grace period, no form. The PASSWORD_RECOVERY listener
      // above stays live, so a genuine recovery session arriving late
      // can still open the form.
      setStatus('invalid')
      return () => {
        alive = false
        listener.subscription.unsubscribe()
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      if (data.session) {
        showForm(data.session)
      } else {
        // Give the recovery event a moment to arrive before declaring
        // the link invalid.
        timer = setTimeout(() => {
          if (alive) setStatus('invalid')
        }, 1000)
      }
    })
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
      listener.subscription.unsubscribe()
    }
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    const err = await updatePassword(password)
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    // Drop the recovery session, then send the user to log in with the
    // new password.
    await signOut()
    navigate('/login', { state: { passwordReset: true } })
  }

  if (status === 'checking') {
    return (
      <AuthCard title="Reset password">
        <p>Loading…</p>
      </AuthCard>
    )
  }

  if (status === 'invalid') {
    return (
      <AuthCard title="Reset password">
        <div className="alert alert-error" role="alert">
          This reset link is invalid or has expired.
        </div>
        <p style={{ fontSize: 14 }}>
          <Link to="/forgot-password">Request a new reset link</Link>
        </p>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Reset password">
      {email && (
        <p className="hint" style={{ marginBottom: 12 }}>
          Resetting password for {email}
        </p>
      )}
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        <div className="field">
          <label htmlFor="reset-password">New password</label>
          <input
            id="reset-password"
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
        <div className="field">
          <label htmlFor="reset-password-confirm">Confirm new password</label>
          <input
            id="reset-password-confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </div>
        <p style={{ fontSize: 14 }}>
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </AuthCard>
  )
}
