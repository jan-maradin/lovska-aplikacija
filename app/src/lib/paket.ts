// Paket lova za delo brez signala: podatki v IndexedDB, ploščice karte v Cache Storage.
import { del, delMany, entries, get, set } from 'idb-keyval'
import {
  IME_PREDPOMNILNIKA_KARTE,
  PREDPONA_PREDPOMNILNIKA_KARTE,
  jeVeljavnaPloscica,
  uskladiSPredpomnilnikom,
} from './predpomnilnikKarte'
import { supabase } from './supabase'

export { IME_PREDPOMNILNIKA_KARTE, jeVeljavnaPloscica }

/** Zbriše predpomnilnike kart prejšnjih različic (ob zagonu aplikacije). */
export async function pocistiStareKarte(): Promise<void> {
  if (!('caches' in window)) return
  const imena = await caches.keys()
  await Promise.all(
    imena
      .filter((i) => i.startsWith(PREDPONA_PREDPOMNILNIKA_KARTE) && i !== IME_PREDPOMNILNIKA_KARTE)
      .map((i) => caches.delete(i)),
  )
}

export type PaketLova = {
  verzija: number
  ustvarjeno: string
  lov: {
    id: string
    naziv: string
    datum: string
    zbor_cas: string | null
    zbor_opis: string | null
    zbor_kraj: { type: 'Point'; coordinates: [number, number] } | null
    pravila: string | null
    vodja_id: string | null
    ld_ime: string
    stanje: string
  }
  lovisce: {
    id: string
    ime: string
    meja: { type: 'MultiPolygon'; coordinates: [number, number][][][] } | null
  } | null
  tocke: {
    id: string
    tip: string
    stevilka: string | null
    ime: string | null
    polozaj: { type: 'Point'; coordinates: [number, number] }
  }[]
  pogoni: {
    id: string
    zap_st: number
    ime: string | null
    razporeditev_objavljena: boolean
    obmocje: { type: 'Polygon'; coordinates: [number, number][][] } | null
    smer_gonje: { type: 'LineString'; coordinates: [number, number][] } | null
    pot_gonjacev: { type: 'MultiLineString'; coordinates: [number, number][][] } | null
    stojisca: {
      id: string
      oznaka: string
      zaporedje: number
      polozaj: { type: 'Point'; coordinates: [number, number] }
      zaklenjeno_za: string | null
    }[]
    razporeditev: {
      id: string
      pogon_id: string
      udelezba_id: string
      vloga: 'strelec' | 'gonjac' | 'gonjac_z_orozjem' | 'vodnik_psa'
      stojisce_pogona_id: string | null
      nastavljac_id: string | null
      iz_zreba: boolean
      pot: { type: 'LineString'; coordinates: [number, number][] } | null
    }[]
  }[]
  udelezenci: {
    id: string
    profil_id: string | null
    je_gost: boolean
    ime: string
    telefon: string | null
    odgovor: string
    zelena_vloga: string | null
  }[]
  risbe: unknown[]
}

export type ShranjenPaket = {
  paket: PaketLova
  preneseno: string
  ploscic: number
  /** V kateri predpomnilnik so bile shranjene ploščice (glej IME_PREDPOMNILNIKA_KARTE). */
  predpomnilnik?: string
}

const kljuc = (lov: string) => `paket:${lov}`

export async function preberiPaket(lov: string): Promise<ShranjenPaket | undefined> {
  const shranjen = await get<ShranjenPaket>(kljuc(lov))
  return shranjen && uskladiSPredpomnilnikom(shranjen)
}

export async function izbrisiPaket(lov: string): Promise<void> {
  await del(kljuc(lov))
}

/** Koliko dni po dnevu lova paket še ostane v napravi (v njem so imena in telefoni udeležencev). */
export const HRAMBA_PAKETA_DNI = 2

/** Zbriše vse pakete lovov (ob odjavi: v napravi ne sme ostati seznam ljudi in telefonov). */
export async function izbrisiVsePakete(): Promise<void> {
  const kljuci = (await entries()).map(([k]) => k).filter((k) => String(k).startsWith('paket:'))
  if (kljuci.length) await delMany(kljuci)
}

/** Zbriše pakete lovov, ki so minili pred več kot HRAMBA_PAKETA_DNI dnevi (ob zagonu aplikacije). */
export async function pocistiStarePakete(danes = new Date()): Promise<number> {
  const meja = new Date(danes)
  meja.setDate(meja.getDate() - HRAMBA_PAKETA_DNI)
  const mejaIso = meja.toISOString().slice(0, 10)
  const stari = (await entries())
    .filter(([k, v]) => String(k).startsWith('paket:') && ((v as ShranjenPaket)?.paket?.lov?.datum ?? '') < mejaIso)
    .map(([k]) => k)
  if (stari.length) await delMany(stari)
  return stari.length
}

/** Prenese podatke lova (s strežnika, prek RLS) in jih shrani v IndexedDB. */
export async function prenesiPodatke(lov: string, ploscic = 0): Promise<ShranjenPaket> {
  const { data, error } = await supabase.rpc('paket_lova', { p_lov: lov })
  if (error) throw error
  if (!data) {
    // lov ni (več) viden: gostu je dostop potekel ali je bil odstranjen; podatkov ne hranimo
    await izbrisiPaket(lov)
    throw new Error('Lova ni mogoče prenesti.')
  }
  const shranjen: ShranjenPaket = {
    paket: data as unknown as PaketLova,
    preneseno: new Date().toISOString(),
    ploscic,
    predpomnilnik: IME_PREDPOMNILNIKA_KARTE,
  }
  await set(kljuc(lov), shranjen)
  return shranjen
}

/** Naloži ploščice karte v predpomnilnik; že shranjenih ne prenaša znova. */
export async function prenesiKarto(
  urlji: readonly string[],
  napredek?: (opravljeno: number, vseh: number) => void,
): Promise<number> {
  if (!('caches' in window)) return 0
  const cache = await caches.open(IME_PREDPOMNILNIKA_KARTE)
  let opravljeno = 0
  let shranjeno = 0
  const vrsta = [...urlji]
  const delavec = async () => {
    for (let url = vrsta.shift(); url; url = vrsta.shift()) {
      try {
        if (!(await cache.match(url))) {
          const odgovor = await fetch(url)
          if (jeVeljavnaPloscica(odgovor)) {
            await cache.put(url, odgovor)
            shranjeno++
          }
        } else shranjeno++
      } catch {
        // ploščice, ki je ni (rob karte), preskočimo
      }
      napredek?.(++opravljeno, urlji.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, delavec))
  return shranjeno
}
