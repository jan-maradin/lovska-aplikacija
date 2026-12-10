import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const kljuc = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !kljuc) {
  throw new Error('Manjka VITE_SUPABASE_URL ali VITE_SUPABASE_PUBLISHABLE_KEY (glej app/.env.example).')
}

/** Ključ, pod katerim supabase-js hrani sejo v localStorage (privzeto ime). */
export const KLJUC_SEJE = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

export const supabase = createClient<Database>(url, kljuc, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: KLJUC_SEJE },
})

export type Supabase = typeof supabase

/**
 * Uporabnik iz shranjene seje, ne glede na to, ali je dostopni žeton še veljaven.
 *
 * Brez signala supabase-js poteklega žetona ne more osvežiti in `getSession()` vrne `null`,
 * shranjene seje pa ne zbriše (zbriše jo le odjava ali zavrnjen osvežitveni žeton). Teren mora
 * delati tudi takrat: paket lova je v napravi, potrebujemo le, kdo je »jaz«.
 */
export function shranjenUporabnik(): string | null {
  try {
    const surovo = localStorage.getItem(KLJUC_SEJE)
    if (!surovo) return null
    const id = (JSON.parse(surovo) as { user?: { id?: unknown } } | null)?.user?.id
    return typeof id === 'string' ? id : null
  } catch {
    return null
  }
}
