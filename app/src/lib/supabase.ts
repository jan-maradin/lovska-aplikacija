import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const kljuc = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !kljuc) {
  throw new Error('Manjka VITE_SUPABASE_URL ali VITE_SUPABASE_PUBLISHABLE_KEY (glej app/.env.example).')
}

export const supabase = createClient<Database>(url, kljuc, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export type Supabase = typeof supabase
