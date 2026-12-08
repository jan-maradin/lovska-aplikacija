// Čista logika razporeditve: kdo je kje v pogonu, kdo je še prost, moja kartica s sosedi.
import { razdalja, azimut, type LatLng } from './geo'

export type VrsticaRazporeditve = {
  id: string
  pogon_id: string
  udelezba_id: string
  vloga: 'strelec' | 'gonjac' | 'gonjac_z_orozjem' | 'vodnik_psa'
  stojisce_pogona_id: string | null
  nastavljac_id: string | null
  iz_zreba: boolean
}
export type StojisceZaRazporeditev = {
  id: string
  oznaka: string
  polozaj: LatLng
  zaklenjeno_za: string | null
}
export type UdelezenecZaRazporeditev = {
  id: string
  ime: string
  zelena_vloga: string | null
  prisoten: boolean
  odgovor: string
}

export type PogledPogona = {
  zasedenost: Map<string, VrsticaRazporeditve>
  prosti: UdelezenecZaRazporeditev[]
  brezStojisca: VrsticaRazporeditve[]
  drugeVloge: VrsticaRazporeditve[]
  prostaStojisca: number
}

/** Kdo je kandidat za razporeditev: prisotni, če je prisotnost že beležena, sicer prijavljeni. */
export function kandidati(udelezenci: readonly UdelezenecZaRazporeditev[]): UdelezenecZaRazporeditev[] {
  const poPrisotnosti = udelezenci.some((u) => u.prisoten)
  return udelezenci.filter((u) => (poPrisotnosti ? u.prisoten : u.odgovor === 'pridem'))
}

export function pogledPogona(
  stojisca: readonly StojisceZaRazporeditev[],
  vrstice: readonly VrsticaRazporeditve[],
  udelezenci: readonly UdelezenecZaRazporeditev[],
): PogledPogona {
  const zasedenost = new Map<string, VrsticaRazporeditve>()
  for (const v of vrstice) if (v.stojisce_pogona_id) zasedenost.set(v.stojisce_pogona_id, v)
  const razporejeni = new Set(vrstice.map((v) => v.udelezba_id))
  return {
    zasedenost,
    prosti: kandidati(udelezenci).filter((u) => !razporejeni.has(u.id)),
    brezStojisca: vrstice.filter((v) => v.vloga === 'strelec' && !v.stojisce_pogona_id),
    drugeVloge: vrstice.filter((v) => v.vloga !== 'strelec'),
    prostaStojisca: stojisca.filter((s) => !zasedenost.has(s.id)).length,
  }
}

export type MojeStojisce = {
  stojisce: StojisceZaRazporeditev
  levo: { oznaka: string; ime: string | null; razdalja: number; azimut: number } | null
  desno: { oznaka: string; ime: string | null; razdalja: number; azimut: number } | null
  nastavljac: string | null
}

/** Moja kartica: stojišče, soseda (z imeni, če sta razporejena) in nastavljač. */
export function mojeStojisce(
  udelezba: string,
  stojisca: readonly StojisceZaRazporeditev[],
  vrstice: readonly VrsticaRazporeditve[],
  imena: ReadonlyMap<string, string>,
): MojeStojisce | null {
  const moja = vrstice.find((v) => v.udelezba_id === udelezba && v.stojisce_pogona_id)
  if (!moja) return null
  const i = stojisca.findIndex((s) => s.id === moja.stojisce_pogona_id)
  const jaz = stojisca[i]
  if (!jaz) return null
  const naStojiscu = new Map(
    vrstice.filter((v) => v.stojisce_pogona_id).map((v) => [v.stojisce_pogona_id!, v.udelezba_id]),
  )
  const sosed = (s: StojisceZaRazporeditev | undefined) => {
    if (!s) return null
    const u = naStojiscu.get(s.id)
    return {
      oznaka: s.oznaka,
      ime: u ? (imena.get(u) ?? null) : null,
      razdalja: razdalja(jaz.polozaj, s.polozaj),
      azimut: azimut(jaz.polozaj, s.polozaj),
    }
  }
  return {
    stojisce: jaz,
    levo: sosed(stojisca[i - 1]),
    desno: sosed(stojisca[i + 1]),
    nastavljac: moja.nastavljac_id ? (imena.get(moja.nastavljac_id) ?? null) : null,
  }
}
