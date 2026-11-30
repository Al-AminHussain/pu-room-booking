import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { Navigate } from 'react-router'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profile } from './types'

interface AuthState {
  user: User | null
  profile: Profile | null
  loading: boolean
  signUp: (
    email: string,
    password: string,
    fullName: string,
    captchaToken?: string,
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signIn: (email: string, password: string, captchaToken?: string) => Promise<string | null>
  resendConfirmation: (email: string) => Promise<string | null>
  requestPasswordReset: (email: string, captchaToken?: string) => Promise<string | null>
  updatePassword: (password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

// Supabase sometimes surfaces its own rate-limit wording (for example
// "Email rate limit exceeded"). Users must never see that raw text.
function friendlyAuthError(message: string): string {
  if (/rate.?limit|too many|429/i.test(message)) {
    return 'Too many requests right now. Please wait a few minutes and try again.'
  }
  // A second account can never be created with the same email — Supabase
  // rejects it (422 "User already registered", no session). Say so
  // plainly instead of showing the raw error.
  if (/already registered/i.test(message)) {
    return 'An account with this email already exists. Please log in instead.'
  }
  return message
}

async function loadProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) return null
  return data as Profile | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      const u = data.session?.user ?? null
      setUser(u)
      setProfile(u ? await loadProfile(u.id) : null)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const u = session?.user ?? null
        setUser(u)
        setProfile(u ? await loadProfile(u.id) : null)
        setLoading(false)
      },
    )
    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function signUp(
    email: string,
    password: string,
    fullName: string,
    captchaToken?: string,
  ): Promise<{ error: string | null; needsConfirmation: boolean }> {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        // The confirmation email must bring the user back to this site,
        // not to the default Supabase URL.
        emailRedirectTo: window.location.origin + '/',
        // Turnstile token, sent only when the widget produced one.
        // Supabase ignores it until CAPTCHA enforcement is turned on.
        ...(captchaToken ? { captchaToken } : {}),
      },
    })
    if (error) return { error: friendlyAuthError(error.message), needsConfirmation: false }
    const newUser = data.user
    if (!newUser) return { error: 'Registration failed. Please try again.', needsConfirmation: false }
    if (!data.session) {
      // Email confirmation is on: no session yet. The caller shows the
      // resend button for this address instead of navigating away.
      return { error: null, needsConfirmation: true }
    }
    // The profile is created by the database trigger (handle_new_user);
    // the client only loads it.
    setProfile(await loadProfile(newUser.id))
    return { error: null, needsConfirmation: false }
  }

  async function signIn(email: string, password: string, captchaToken?: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      ...(captchaToken ? { options: { captchaToken } } : {}),
    })
    // Unconfirmed email is the one failure the login page must tell apart
    // from a wrong password, so it can offer to resend the confirmation
    // email. Every other failure keeps the generic message.
    if (error) {
      if (/not confirmed/i.test(error.message)) return 'EMAIL_NOT_CONFIRMED'
      return 'Invalid email or password.'
    }
    const u = data.user
    if (u) setProfile(await loadProfile(u.id))
    return null
  }

  async function resendConfirmation(email: string): Promise<string | null> {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    })
    if (error) return friendlyAuthError(error.message)
    return null
  }

  async function requestPasswordReset(email: string, captchaToken?: string): Promise<string | null> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password',
      ...(captchaToken ? { captchaToken } : {}),
    })
    if (!error) return null
    // Only a rate limit is ever shown. GoTrue already answers an
    // unregistered address with success, and every other failure is
    // swallowed so the caller can never reveal whether the address is
    // registered.
    if (/rate.?limit|too many|429/i.test(error.message)) {
      return friendlyAuthError(error.message)
    }
    return null
  }

  async function updatePassword(password: string): Promise<string | null> {
    const { error } = await supabase.auth.updateUser({ password })
    if (!error) return null
    if (/rate.?limit|too many|429/i.test(error.message)) {
      return friendlyAuthError(error.message)
    }
    return 'Could not update your password. Please request a new reset link.'
  }

  async function signOut(): Promise<void> {
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signUp, signIn, resendConfirmation, requestPasswordReset, updatePassword, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

/** Current signed-in user's profile, read fresh from the database. */
export async function getCurrentProfile(): Promise<Profile | null> {
  const { data } = await supabase.auth.getUser()
  const u = data.user
  return u ? loadProfile(u.id) : null
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="loading">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export function RequireRole({
  role,
  children,
}: {
  role: 'student' | 'admin'
  children: ReactNode
}) {
  const { user, profile, loading } = useAuth()
  if (loading) return <p className="loading">Loading…</p>
  // Logged-out users go to the matching sign-in page: admins to the
  // dedicated admin sign-in, everyone else to the student login.
  if (!user) {
    return <Navigate to={role === 'admin' ? '/office-7k2/login' : '/login'} replace />
  }
  // The role comes from the profiles table (trusted source), never from the
  // browser. A signed-in user with the wrong role is denied and sent to a
  // regular page — never shown the admin area. Students are denied here
  // AND by RLS on every admin operation.
  if (!profile || profile.role !== role) {
    return <Navigate to="/rooms" replace />
  }
  return <>{children}</>
}
