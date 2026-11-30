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
  signUp: (email: string, password: string, fullName: string) => Promise<string | null>
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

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
  ): Promise<string | null> {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    if (error) return error.message
    const newUser = data.user
    if (!newUser) return 'Registration failed. Please try again.'
    if (!data.session) {
      return 'Account created. Please check your email to confirm it, then log in.'
    }
    // Create the profile with the default student role. The database only
    // allows role = 'student' here; admin promotion happens in the dashboard.
    const { error: profileError } = await supabase.from('profiles').insert({
      id: newUser.id,
      full_name: fullName,
      role: 'student',
    })
    if (profileError) {
      // A profile may already exist (e.g. re-registration); reload it.
      const existing = await loadProfile(newUser.id)
      if (!existing) return 'Account created but the profile could not be saved. Please contact an administrator.'
      setProfile(existing)
    } else {
      setProfile(await loadProfile(newUser.id))
    }
    return null
  }

  async function signIn(email: string, password: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) return 'Invalid email or password.'
    const u = data.user
    if (u) setProfile(await loadProfile(u.id))
    return null
  }

  async function signOut(): Promise<void> {
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signUp, signIn, signOut }}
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
