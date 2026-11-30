import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AuthCard } from './Auth'
import { useAuth } from '../lib/auth'
import { CAPTCHA_ENABLED, TurnstileWidget } from '../components/TurnstileWidget'

export function ForgotPassword() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  // Anti-spam cooldown: after a link is sent, the button stays disabled
  // for 30 seconds. One timer per send; typing never resets it.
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
    setError(null)
    setBusy(true)
    const err = await requestPasswordReset(email.trim(), captchaToken ?? undefined)
    setBusy(false)
    resetCaptcha()
    if (err) {
      setError(err)
      return
    }
    setSent(true)
    startCooldown()
  }

  function onEmailChange(value: string) {
    setEmail(value)
    // Editing the email after a link was sent starts over: the sent
    // message belongs to the address it was sent to.
    if (sent) setSent(false)
  }

  return (
    <AuthCard title="Forgot Password?">
      <form className="form" onSubmit={onSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        {sent && (
          <div className="alert alert-info" role="status">
            If an account exists with this email, you'll receive a password reset link.
          </div>
        )}
        <div className="field">
          <label htmlFor="forgot-email">Email</label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
          />
        </div>
        {sent ? (
          <div>
            <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaReset} />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || cooldown > 0 || (CAPTCHA_ENABLED && !captchaToken)}
            >
              {busy ? 'Sending…' : cooldown > 0 ? `Wait ${cooldown}s…` : 'Send again'}
            </button>
          </div>
        ) : (
          <div>
            <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaReset} />
            <button type="submit" className="btn btn-primary" disabled={busy || (CAPTCHA_ENABLED && !captchaToken)}>
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
          </div>
        )}
        <p style={{ fontSize: 14 }}>
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </AuthCard>
  )
}
