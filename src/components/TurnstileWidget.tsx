import { useEffect, useRef, useState } from 'react'

// Cloudflare Turnstile widget, using the raw Turnstile JS API — no extra
// dependency. The Site Key is public by design (it ships in the browser
// bundle); the Secret Key lives only in the Supabase dashboard and never
// appears in this codebase. Supabase verifies the token server-side, so
// the widget on its own protects nothing until enforcement is turned on
// there with the real keys.
const TURNSTILE_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export const TURNSTILE_SITE_KEY = import.meta.env
  .VITE_TURNSTILE_SITE_KEY as string | undefined
export const CAPTCHA_ENABLED = Boolean(TURNSTILE_SITE_KEY)

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string
      callback?: (token: string) => void
      'expired-callback'?: () => void
      'error-callback'?: () => void
    },
  ) => string
  reset: (widgetId?: string) => void
  remove: (widgetId?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

// The script is loaded at most once per page, shared by every auth form.
let scriptPromise: Promise<TurnstileApi> | null = null

function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window !== 'undefined' && window.turnstile) {
    return Promise.resolve(window.turnstile)
  }
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = TURNSTILE_SRC
      script.async = true
      script.defer = true
      script.onload = () => {
        if (window.turnstile) resolve(window.turnstile)
        else reject(new Error('Turnstile script loaded without an API'))
      }
      script.onerror = () =>
        reject(new Error('Turnstile script failed to load'))
      document.head.appendChild(script)
    })
  }
  return scriptPromise
}

export function TurnstileWidget({
  onToken,
  onError,
  resetKey,
}: {
  onToken: (token: string | null) => void
  onError?: () => void
  resetKey: number
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const callbacksRef = useRef({ onToken, onError })
  callbacksRef.current = { onToken, onError }

  // Render the widget once the script is ready. The widget is removed on
  // unmount so a later mount never leaves a stale widget behind.
  useEffect(() => {
    if (!CAPTCHA_ENABLED || !TURNSTILE_SITE_KEY) return
    let cancelled = false
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return
        if (widgetIdRef.current) return
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (token) => callbacksRef.current.onToken(token),
          'expired-callback': () => callbacksRef.current.onToken(null),
          'error-callback': () => callbacksRef.current.onError?.(),
        })
      })
      .catch(() => {
        if (!cancelled) setLoadError(true)
        callbacksRef.current.onError?.()
      })
    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          // Already gone.
        }
        widgetIdRef.current = null
      }
    }
    // Render exactly once per mount; token changes flow through callbacksRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The parent bumps resetKey after every submit attempt: Turnstile tokens
  // are single-use and short-lived, so a used token must never be sent twice.
  useEffect(() => {
    if (resetKey === 0) return
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current)
      } catch {
        // Already gone.
      }
    }
    callbacksRef.current.onToken(null)
  }, [resetKey])

  if (!CAPTCHA_ENABLED) return null
  if (loadError) {
    return (
      <p className="hint" role="alert">
        Could not load the security check. Please reload the page and try
        again.
      </p>
    )
  }
  return <div ref={containerRef} style={{ margin: '4px 0 12px' }} />
}
