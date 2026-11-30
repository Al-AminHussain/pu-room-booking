import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { getCurrentProfile, useAuth } from '../lib/auth'
import { CAPTCHA_ENABLED, TurnstileWidget } from '../components/TurnstileWidget'

export function AuthCard({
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
  const location = useLocation()
  const passwordReset =
    (location.state as { passwordReset?: boolean } | null)?.passwordReset === true
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notConfirmed, setNotConfirmed] = useState(false)
  const [resent, setResent] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)
  // Turnstile token: the submit button stays disabled until the widget
  // produces one (only when a site key is configured). Tokens are
  // single-use — every attempt clears the token and resets the widget.
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = useState(0)

  function resetCaptcha() {
    setCaptchaToken(null)
    setCaptchaReset((n) => n + 1)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotConfirmed(false)
    setResent(false)
    setBusy(true)
    const err = await signIn(email.trim(), password, captchaToken ?? undefined)
    setBusy(false)
    resetCaptcha()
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
        {passwordReset && (
          <div className="alert alert-info" role="status">
            Your password has been updated. Please log in with your new password.
          </div>
        )}
        {notConfirmed && (
          <div style={{ marginTop: 8 }}>
            <p className="hint" style={{ marginBottom: 8 }}>
              Didn't get the email? You can resend it.
            </p>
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
        <p style={{ fontSize: 14 }}>
          <Link to="/forgot-password">Forgot Password?</Link>
        </p>
        <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaReset} />
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy || (CAPTCHA_ENABLED && !captchaToken)}>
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
  // Turnstile token: the submit button stays disabled until the widget
  // produces one (only when a site key is configured). Tokens are
  // single-use — every attempt clears the token and resets the widget.
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = useState(0)

  function resetCaptcha() {
    setCaptchaToken(null)
    setCaptchaReset((n) => n + 1)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const err = await signIn(email.trim(), password, captchaToken ?? undefined)
    if (err) {
      setBusy(false)
      resetCaptcha()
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
    resetCaptcha()
    if (freshProfile?.role === 'admin') {
      navigate('/office-7k2')
      return
    }
    await signOut()
    setError('This account does not have administrator access.')
  }

  return (
    <AuthCard title="Admin sign in">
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
        <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaReset} />
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy || (CAPTCHA_ENABLED && !captchaToken)}>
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
export const PASSWORD_CHECKS = [
  { label: '8+ characters', test: (pw: string) => pw.length >= 8 },
  { label: 'Uppercase and lowercase', test: (pw: string) => /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
  { label: 'A number', test: (pw: string) => /\d/.test(pw) },
  { label: 'A symbol', test: (pw: string) => /[^A-Za-z0-9]/.test(pw) },
]

// Score 0–4; index 0 and 1 are both Weak so a 1-point password is not
// flattered with "Fair".
export const STRENGTH_LABELS = ['Weak', 'Weak', 'Fair', 'Good', 'Strong']
export const STRENGTH_COLORS = ['#c0392b', '#c0392b', '#e67e22', '#7a9e1d', '#1e7b34']

export function Register() {
  const { signUp, resendConfirmation } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const strength = PASSWORD_CHECKS.reduce((n, c) => n + (c.test(password) ? 1 : 0), 0)
  // Set once a registration succeeds but the email is still unconfirmed:
  // the form then shows a resend button for this address instead of the
  // "Create account" button.
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)
  // Resends from this page are capped at 3 per page load. The cap resets
  // on reload; the server-side 60-second window between confirmation
  // sends is the real backstop.
  const [resendCount, setResendCount] = useState(0)
  // Anti-spam cooldown: once validation passes, the button stays disabled
  // for 30 seconds. One timer per submit; typing never resets it. The
  // same cooldown gates the resend button.
  const [cooldown, setCooldown] = useState(0)
  const cooldownLeft = useRef(0)
  const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  // Turnstile token: the submit button stays disabled until the widget
  // produces one (only when a site key is configured). Tokens are
  // single-use — every attempt clears the token and resets the widget.
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = useState(0)

  function resetCaptcha() {
    setCaptchaToken(null)
    setCaptchaReset((n) => n + 1)
  }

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
    // While the resend button is shown, Enter must not re-submit the form.
    if (registeredEmail) return
    setError(null)
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    // The cooldown starts only after validation passes, so a typo does
    // not cost the user 30 seconds.
    startCooldown()
    setBusy(true)
    const result = await signUp(email.trim(), password, fullName.trim(), captchaToken ?? undefined)
    setBusy(false)
    resetCaptcha()
    if (result.error) {
      setError(result.error)
      return
    }
    if (result.needsConfirmation) {
      setRegisteredEmail(email.trim())
      setInfo(`Account created. We sent a confirmation email to ${email.trim()} — please check your inbox, then log in.`)
      return
    }
    navigate('/dashboard')
  }

  async function onResend() {
    if (!registeredEmail || resendCount >= 3) return
    setResendBusy(true)
    const err = await resendConfirmation(registeredEmail)
    setResendBusy(false)
    // Every resend attempt restarts the 30-second cooldown.
    startCooldown()
    setResendCount((c) => c + 1)
    if (err) {
      setError(err)
      return
    }
    setResent(true)
  }

  function onEmailChange(value: string) {
    setEmail(value)
    // Editing the email after a successful registration starts over: the
    // resend button belongs to the address that was registered.
    if (registeredEmail !== null) {
      setRegisteredEmail(null)
      setResendCount(0)
      setResent(false)
      setInfo(null)
    }
  }

  return (
    <AuthCard title="Register as a student">
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        {info && (
          <div className="alert alert-info" role="status">{info}</div>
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
            onChange={(e) => onEmailChange(e.target.value)}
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
        {registeredEmail ? (
          <div>
            <p className="hint" style={{ marginBottom: 8 }}>
              Didn't get the email? You can resend it.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={resendBusy || cooldown > 0 || resendCount >= 3}
              onClick={() => void onResend()}
            >
              {resendBusy ? 'Sending…' : cooldown > 0 ? `Wait ${cooldown}s…` : 'Resend confirmation email'}
            </button>
            {resent && resendCount < 3 && (
              <p className="hint" style={{ marginTop: 6 }} role="status">
                Confirmation email sent — check your inbox.
              </p>
            )}
            {resendCount >= 3 && (
              <p className="hint" style={{ marginTop: 6 }} role="status">
                You've requested several confirmation emails. Please check your inbox (and spam folder) — or use the Resend option on the login page.
              </p>
            )}
          </div>
        ) : (
          <div>
            <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaReset} />
            <button type="submit" className="btn btn-primary" disabled={busy || cooldown > 0 || (CAPTCHA_ENABLED && !captchaToken)}>
              {busy ? 'Creating account…' : cooldown > 0 ? `Wait ${cooldown}s…` : 'Create account'}
            </button>
          </div>
        )}
        <p style={{ fontSize: 14 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthCard>
  )
}
