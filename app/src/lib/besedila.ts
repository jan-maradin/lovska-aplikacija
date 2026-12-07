// Slovenski nazivi za naštevne tipe iz baze in oblikovanje datumov.
import type { Enums } from './database.types'

export const VLOGA_LD: Record<Enums<'vloga_ld'>, string> = {
  skrbnik: 'Skrbnik',
  gospodar: 'Gospodar',
  vodja_lova: 'Vodja lova',
  clan: 'Član',
  pripravnik: 'Pripravnik',
}

export const VLOGA_LOVA: Record<Enums<'vloga_lova'>, string> = {
  strelec: 'Strelec',
  gonjac: 'Gonjač',
  gonjac_z_orozjem: 'Gonjač z orožjem',
  vodnik_psa: 'Vodnik psa',
}

export const NALOGA_LOVA: Record<Enums<'naloga_lova'>, string> = {
  namestnik: 'Namestnik vodje',
  vodja_gonje: 'Vodja gonje',
  nastavljac: 'Nastavljač',
  prva_pomoc: 'Prva pomoč',
  odvoz: 'Odvoz divjadi',
  krvosledec: 'Krvosledec',
}

export const ODGOVOR: Record<Enums<'odgovor_vabila'>, string> = {
  vabljen: 'Ni odgovoril',
  pridem: 'Pride',
  morda: 'Morda',
  ne_pridem: 'Ne pride',
}

export const STANJE_LOVA: Record<Enums<'stanje_lova'>, string> = {
  osnutek: 'Osnutek',
  objavljen: 'Objavljen',
  v_teku: 'V teku',
  koncan: 'Končan',
  odpovedan: 'Odpovedan',
}

export const TIP_TOCKE: Record<Enums<'tip_tocke'>, string> = {
  stojisce: 'Stojišče',
  preza: 'Preža',
  zbiralisce: 'Zbirališče',
  parkirisce: 'Parkirišče',
  krmisce: 'Krmišče',
  mejnik: 'Mejnik',
  drugo: 'Drugo',
}

export const VIDNOST: Record<Enums<'vidnost'>, string> = {
  vsi: 'Vsi udeleženci',
  vodstvo: 'Samo vodstvo lova',
  jaz: 'Samo jaz',
}

export const SPOL: Record<Enums<'spol_divjadi'>, string> = { m: 'Samec', z: 'Samica', neznano: 'Neznano' }

/** Datum iz baze ('2027-01-09') kot lokalni datum brez premika časovnega pasu. */
export function datumIzBaze(d: string): Date {
  const [l, m, dan] = d.split('-').map(Number)
  return new Date(l ?? 1970, (m ?? 1) - 1, dan ?? 1)
}

export function datumVBazo(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const dolgDatum = new Intl.DateTimeFormat('sl-SI', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const kratekDatum = new Intl.DateTimeFormat('sl-SI', { weekday: 'short', day: 'numeric', month: 'short' })
const ura = new Intl.DateTimeFormat('sl-SI', { hour: '2-digit', minute: '2-digit' })

export function oblikujDatum(d: string, kratko = false): string {
  return (kratko ? kratekDatum : dolgDatum).format(datumIzBaze(d))
}

/** '07:30:00' → '7.30' */
export function oblikujUro(cas: string | null | undefined): string {
  if (!cas) return ''
  const [h, m] = cas.split(':')
  return `${Number(h)}.${m ?? '00'}`
}

export function oblikujCas(ts: string): string {
  return ura.format(new Date(ts))
}

/** Koliko dni do datuma: 'danes', 'jutri', 'čez 5 dni', 'pred 2 dnevoma'. */
export function relativniDan(d: string, danes = new Date()): string {
  const a = datumIzBaze(d)
  const b = new Date(danes.getFullYear(), danes.getMonth(), danes.getDate())
  const dni = Math.round((a.getTime() - b.getTime()) / 86400000)
  if (dni === 0) return 'danes'
  if (dni === 1) return 'jutri'
  if (dni === -1) return 'včeraj'
  if (dni > 1) return `čez ${dni} ${dvojina(dni, 'dan', 'dneva', 'dni', 'dni')}`
  return `pred ${-dni} ${dvojina(-dni, 'dnevom', 'dnevoma', 'dnevi', 'dnevi')}`
}

/** Slovenska števila: 1 dan, 2 dneva, 3 dni, 5 dni. */
export function dvojina(n: number, ena: string, dve: string, tri: string, pet: string): string {
  const s = Math.abs(n) % 100
  if (s === 1) return ena
  if (s === 2) return dve
  if (s === 3 || s === 4) return tri
  return pet
}

export function polnoIme(p: { ime?: string | null; priimek?: string | null } | null | undefined): string {
  const ime = `${p?.ime ?? ''} ${p?.priimek ?? ''}`.trim()
  return ime || 'Brez imena'
}

export function zacetnice(ime: string): string {
  const deli = ime.trim().split(/\s+/).filter(Boolean)
  return ((deli[0]?.[0] ?? '') + (deli.length > 1 ? deli[deli.length - 1]![0] : '')).toUpperCase() || '?'
}

/** Telefon za povezavo tel: (brez presledkov). */
export function telefonPovezava(t: string): string {
  return `tel:${t.replace(/[^\d+]/g, '')}`
}
