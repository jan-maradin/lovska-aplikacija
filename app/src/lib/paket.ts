// Paket lova za delo brez signala: podatki v IndexedDB, ploščice karte v Cache Storage.
import { del, get, set } from 'idb-keyval'
import { supabase } from './supabase'

export const IME_PREDPOMNILNIKA_KARTE = 'karta'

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

export type ShranjenPaket = { paket: PaketLova; preneseno: string; ploscic: number }

const kljuc = (lov: string) => `paket:${lov}`

export async function preberiPaket(lov: string): Promise<ShranjenPaket | undefined> {
  return get<ShranjenPaket>(kljuc(lov))
}

export async function izbrisiPaket(lov: string): Promise<void> {
  await del(kljuc(lov))
}

/** Prenese podatke lova (s strežnika, prek RLS) in jih shrani v IndexedDB. */
export async function prenesiPodatke(lov: string, ploscic = 0): Promise<ShranjenPaket> {
  const { data, error } = await supabase.rpc('paket_lova', { p_lov: lov })
  if (error) throw error
  if (!data) throw new Error('Lova ni mogoče prenesti.')
  const shranjen: ShranjenPaket = {
    paket: data as unknown as PaketLova,
    preneseno: new Date().toISOString(),
    ploscic,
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
          if (odgovor.ok) {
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
