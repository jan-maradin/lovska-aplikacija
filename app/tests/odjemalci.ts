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

/**
 * Vpiše člana v LD tako kot aplikacija: skrbnik ustvari povabilo, član ga sprejme.
 * Neposreden vpis v `clanstvo` baza zavrne (migracija 07), da skrbnik ne more »vpisati«
 * poljubne osebe in prebrati njenega telefona.
 */
export async function vpisiVLd(
  skrbnik: Odjemalec,
  ld: string,
  clovek: Odjemalec,
  vloge: Database['public']['Enums']['vloga_ld'][] = ['clan'],
): Promise<void> {
  const p = await skrbnik.from('povabilo_clan').insert({ ld_id: ld, vloge }).select('zeton').single()
  if (p.error || !p.data) throw new Error(`Povabilo: ${p.error?.message}`)
  const s = await clovek.rpc('sprejmi_povabilo', { p_zeton: p.data.zeton })
  if (s.error) throw new Error(`Sprejem povabila: ${s.error.message}`)
}
