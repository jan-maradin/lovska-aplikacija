// Pomočniki za integracijske teste in seed: pravi uporabniki prek Auth API (ne SQL).
// Pogoj v projektu Supabase: Confirm email = OFF (za člane), Anonymous sign-ins = ON (za goste).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/database.types'

export type Odjemalec = SupabaseClient<Database>

function okolje(ime: string): string {
  const v = process.env[ime]
  if (!v) throw new Error(`Manjka ${ime} v app/.env.local`)
  return v
}

export function nov(): Odjemalec {
  return createClient<Database>(okolje('VITE_SUPABASE_URL'), okolje('VITE_SUPABASE_PUBLISHABLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Prijavi obstoječega ali registrira novega testnega uporabnika (@lov.test). */
export async function clan(
  email: string,
  ime: string,
  priimek: string,
  telefon = '',
): Promise<{ db: Odjemalec; uid: string }> {
  const db = nov()
  const geslo = okolje('TEST_GESLO')
  const prijava = await db.auth.signInWithPassword({ email, password: geslo })
  if (!prijava.error && prijava.data.user) return { db, uid: prijava.data.user.id }
  const reg = await db.auth.signUp({ email, password: geslo, options: { data: { ime, priimek, telefon } } })
  if (reg.error) throw new Error(`Registracija ${email}: ${reg.error.message}`)
  if (!reg.data.session) {
    throw new Error(
      'Registracija zahteva potrditev e-pošte. V Supabase izklopi Authentication → Confirm email.',
    )
  }
  return { db, uid: reg.data.user!.id }
}

export async function gost(): Promise<{ db: Odjemalec; uid: string }> {
  const db = nov()
  const { data, error } = await db.auth.signInAnonymously()
  if (error)
    throw new Error(`Anonimna prijava: ${error.message} (vklopi Authentication → Anonymous sign-ins)`)
  return { db, uid: data.user!.id }
}

export const nakljucno = () => Math.random().toString(36).slice(2, 8)
