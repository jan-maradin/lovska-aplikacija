// Geometrija: GeoJSON iz PostGIS, zapis v EWKT, razdalje, smeri in sosedje na liniji stojišč.

export type Lng = number
export type Lat = number
export type Koordinata = [Lng, Lat] | [Lng, Lat, number]

export type Tocka = { type: 'Point'; coordinates: Koordinata }
export type Crta = { type: 'LineString'; coordinates: Koordinata[] }
export type VecCrt = { type: 'MultiLineString'; coordinates: Koordinata[][] }
export type Poligon = { type: 'Polygon'; coordinates: Koordinata[][] }
export type VecPoligonov = { type: 'MultiPolygon'; coordinates: Koordinata[][][] }
export type Geometrija = Tocka | Crta | VecCrt | Poligon | VecPoligonov

/** Leaflet uporablja [lat, lng]. */
export type LatLng = [Lat, Lng]

const R = 6371008.8 // srednji polmer Zemlje v metrih

export function jeGeometrija(v: unknown): v is Geometrija {
  return !!v && typeof v === 'object' && 'type' in v && 'coordinates' in v
}

export function vTocko(v: unknown): Tocka | null {
  return jeGeometrija(v) && v.type === 'Point' ? v : null
}

export function vLatLng(k: Koordinata): LatLng {
  return [k[1], k[0]]
}

function koordinateEwkt(k: readonly number[]): string {
  return `${k[0]} ${k[1]}`
}

function obroc(o: readonly Koordinata[]): string {
  const zaprt =
    o.length > 0 && (o[0]![0] !== o[o.length - 1]![0] || o[0]![1] !== o[o.length - 1]![1]) ? [...o, o[0]!] : o
  return `(${zaprt.map(koordinateEwkt).join(',')})`
}

/** Pretvori GeoJSON v EWKT (SRID 4326), ki ga PostGIS sprejme v stolpec geometry. */
export function vEwkt(g: Geometrija): string {
  switch (g.type) {
    case 'Point':
      return `SRID=4326;POINT(${koordinateEwkt(g.coordinates)})`
    case 'LineString':
      return `SRID=4326;LINESTRING(${g.coordinates.map(koordinateEwkt).join(',')})`
    case 'MultiLineString':
      return `SRID=4326;MULTILINESTRING(${g.coordinates.map((c) => `(${c.map(koordinateEwkt).join(',')})`).join(',')})`
    case 'Polygon':
      return `SRID=4326;POLYGON(${g.coordinates.map(obroc).join(',')})`
    case 'MultiPolygon':
      return `SRID=4326;MULTIPOLYGON(${g.coordinates.map((p) => `(${p.map(obroc).join(',')})`).join(',')})`
  }
}

export function tockaEwkt(lat: Lat, lng: Lng): string {
  return `SRID=4326;POINT(${lng} ${lat})`
}

const rad = (x: number) => (x * Math.PI) / 180
const stop = (x: number) => (x * 180) / Math.PI

/** Razdalja v metrih (haversine). */
export function razdalja(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Azimut od a proti b v stopinjah od severa (0–360). */
export function azimut(a: LatLng, b: LatLng): number {
  const f1 = rad(a[0])
  const f2 = rad(b[0])
  const dl = rad(b[1] - a[1])
  const y = Math.sin(dl) * Math.cos(f2)
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)
  return (stop(Math.atan2(y, x)) + 360) % 360
}

const STRANI = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'] as const
export function stranNeba(kot: number): (typeof STRANI)[number] {
  return STRANI[Math.round((((kot % 360) + 360) % 360) / 45) % 8]!
}

/** Dolžina črte v metrih. */
export function dolzina(tocke: readonly LatLng[]): number {
  let d = 0
  for (let i = 1; i < tocke.length; i++) d += razdalja(tocke[i - 1]!, tocke[i]!)
  return d
}

/** Površina poligona v hektarjih (sferični približek, dovolj natančen za lovišča). */
export function povrsinaHa(obroc: readonly LatLng[]): number {
  if (obroc.length < 3) return 0
  let vsota = 0
  for (let i = 0; i < obroc.length; i++) {
    const [lat1, lng1] = obroc[i]!
    const [lat2, lng2] = obroc[(i + 1) % obroc.length]!
    vsota += rad(lng2 - lng1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)))
  }
  return Math.abs((vsota * R * R) / 2) / 10000
}

/** Razdalja zaokrožena za prikaz: do 1 km na 5 m, nad tem v km z eno decimalko. */
export function oblikujRazdaljo(m: number): string {
  if (!Number.isFinite(m)) return '–'
  if (m < 1000) return `${Math.max(0, Math.round(m / 5) * 5)} m`
  return `${(m / 1000).toLocaleString('sl-SI', { maximumFractionDigits: 1 })} km`
}

/** Ocena hoje: 15 min/km + 1 min na 10 m vzpona (pravilo iz dema). */
export function minuteHoje(dolzinaM: number, vzponM = 0): number {
  return Math.max(1, Math.round((dolzinaM / 1000) * 15 + vzponM / 10))
}

export type StojisceNaLiniji = { id: string; oznaka: string; polozaj: LatLng }
export type Sosed = { stojisce: StojisceNaLiniji; razdalja: number; azimut: number }

/** Levi in desni sosed na liniji (vrstni red je vrstni red stojišč v pogonu). */
export function sosedje(
  stojisca: readonly StojisceNaLiniji[],
  id: string,
): { levo: Sosed | null; desno: Sosed | null } {
  const i = stojisca.findIndex((s) => s.id === id)
  if (i < 0) return { levo: null, desno: null }
  const jaz = stojisca[i]!
  const sosed = (s: StojisceNaLiniji | undefined): Sosed | null =>
    s
      ? { stojisce: s, razdalja: razdalja(jaz.polozaj, s.polozaj), azimut: azimut(jaz.polozaj, s.polozaj) }
      : null
  return { levo: sosed(stojisca[i - 1]), desno: sosed(stojisca[i + 1]) }
}

/** Naravni vrstni red oznak stojišč: 1, 2, 10, 10a. */
export function primerjajOznake(a: string, b: string): number {
  return a.localeCompare(b, 'sl', { numeric: true, sensitivity: 'base' })
}

/** Povezava za navigacijo z avtom (odpre Google Maps ali privzeto aplikacijo). */
export function povezavaNavigacije(t: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${t[0].toFixed(6)},${t[1].toFixed(6)}`
}

/** Najbližja točka na črti (za smer pogleda stojišča proti pogonu). */
export function najblizja(t: LatLng, tocke: readonly LatLng[]): LatLng | null {
  let naj: LatLng | null = null
  let d = Infinity
  for (const p of tocke) {
    const x = razdalja(t, p)
    if (x < d) {
      d = x
      naj = p
    }
  }
  return naj
}

/** Središče okvirja točk. */
export function sredisce(tocke: readonly LatLng[]): LatLng | null {
  if (!tocke.length) return null
  const lat = tocke.reduce((s, p) => s + p[0], 0) / tocke.length
  const lng = tocke.reduce((s, p) => s + p[1], 0) / tocke.length
  return [lat, lng]
}

/** Najkrajša razdalja (m) od točke do črte; za kratke razdalje (gozd) zadošča ravninski približek. */
export function razdaljaDoCrte(t: LatLng, crta: readonly LatLng[]): number {
  if (!crta.length) return Infinity
  if (crta.length === 1) return razdalja(t, crta[0]!)
  const kx = Math.cos(rad(t[0])) * (Math.PI / 180) * R
  const ky = (Math.PI / 180) * R
  const xy = (p: LatLng) => [(p[1] - t[1]) * kx, (p[0] - t[0]) * ky] as const
  let naj = Infinity
  for (let i = 1; i < crta.length; i++) {
    const [ax, ay] = xy(crta[i - 1]!)
    const [bx, by] = xy(crta[i]!)
    const dx = bx - ax
    const dy = by - ay
    const d2 = dx * dx + dy * dy
    const u = d2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / d2)) : 0
    naj = Math.min(naj, Math.hypot(ax + u * dx, ay + u * dy))
  }
  return naj
}

/**
 * Smer pogleda stojišča proti pogonu: proti najbližji točki poti gonje (kot v demu),
 * sicer proti sredini območja pogona; brez podatkov null.
 */
export function smerProtiPogonu(
  stojisce: LatLng,
  potiGonje: readonly LatLng[],
  obmocje: readonly LatLng[],
): number | null {
  const cilj = potiGonje.length ? najblizja(stojisce, potiGonje) : sredisce(obmocje)
  return cilj && razdalja(stojisce, cilj) > 5 ? azimut(stojisce, cilj) : null
}

/**
 * Obris široke puščice vzdolž črte (smer gonje): telo enake širine, na koncu konica.
 * Računa v lokalni ravnini v metrih (zadošča za razdalje pogona), vrne zaprt obroč.
 * Širina je privzeto sorazmerna dolžini (12 %, 45–140 m).
 */
export function puscicaSmeri(tocke: readonly LatLng[], sirinaM?: number): LatLng[] {
  if (tocke.length < 2) return []
  const lat0 = (tocke[0]![0] * Math.PI) / 180
  const mx = 111320 * Math.cos(lat0)
  const my = 110540
  const p = tocke.map(([la, lo]) => [lo * mx, la * my] as [number, number])
  const nazaj = ([x, y]: [number, number]): LatLng => [y / my, x / mx]
  const skupaj = dolzina(tocke)
  if (skupaj < 1) return []
  const w = sirinaM ?? Math.min(140, Math.max(45, skupaj * 0.12))
  const glava = Math.min(w * 1.6, skupaj * 0.45)

  // telo do začetka konice: odreži zadnji del črte za dolžino glave
  const telo: [number, number][] = [p[0]!]
  let ostane = skupaj - glava
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!
    const b = p[i]!
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d >= ostane) {
      const t = d ? ostane / d : 0
      telo.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      break
    }
    telo.push(b)
    ostane -= d
  }
  const konec = p[p.length - 1]!

  const normala = (i: number): [number, number] => {
    const a = telo[Math.max(0, i - 1)]!
    const b = telo[Math.min(telo.length - 1, i + 1)]!
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const n = Math.hypot(dx, dy) || 1
    return [-dy / n, dx / n]
  }
  const levo: [number, number][] = []
  const desno: [number, number][] = []
  telo.forEach((t, i) => {
    const [nx, ny] = normala(i)
    // rahlo zoženje na začetku: puščica »izhaja« iz točke
    const h = (w / 2) * (i === 0 ? 0.55 : 1)
    levo.push([t[0] + nx * h, t[1] + ny * h])
    desno.push([t[0] - nx * h, t[1] - ny * h])
  })
  const [nx, ny] = normala(telo.length - 1)
  const baza = telo[telo.length - 1]!
  const hg = w * 1.1
  const obroc = [
    ...levo,
    [baza[0] + nx * hg, baza[1] + ny * hg] as [number, number],
    konec,
    [baza[0] - nx * hg, baza[1] - ny * hg] as [number, number],
    ...desno.reverse(),
  ]
  return [...obroc, obroc[0]!].map(nazaj)
}

/**
 * Točke na enakih razdaljah (v enotah, ki jih vrne `projekcija`, npr. zaslonskih pikslih)
 * vzdolž črte, s smerjo. Za enakomerno razporejene puščice ne glede na gostoto oglišč.
 */
export function tockeVzdolz<T>(
  tocke: readonly T[],
  projekcija: (t: T) => [number, number],
  razmik: number,
  zamik = razmik / 2,
): { x: number; y: number; kot: number }[] {
  const p = tocke.map(projekcija)
  const izhod: { x: number; y: number; kot: number }[] = []
  let naslednja = zamik
  let prevozeno = 0
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!
    const b = p[i]!
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    // kot kot pri azimutu: 0 = navzgor, v smeri urinega kazalca (zaslon: y narašča navzdol)
    const kot = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI
    while (d > 0 && naslednja <= prevozeno + d) {
      const t = (naslednja - prevozeno) / d
      izhod.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, kot })
      naslednja += razmik
    }
    prevozeno += d
  }
  return izhod
}
