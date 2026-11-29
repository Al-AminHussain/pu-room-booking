import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase configuration. Copy .env.example to .env.local and fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
  )
}

// The publishable/anon key is client-safe by design. It is only safe because
// every exposed table has Row Level Security enabled (see
// supabase/migrations/001_init.sql). Never put a service_role or secret key
// in browser code.
export const supabase = createClient(supabaseUrl, supabaseAnonKey)
