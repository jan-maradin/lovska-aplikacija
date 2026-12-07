// Uvoz meje lovišča ali revirja iz GeoJSON, KML ali GPX (izvoz iz Lisjaka, Google Earth, Garmin …).
import type { Koordinata, VecPoligonov } from './geo'

export class NapakaUvoza extends Error {}

function zapriObroc(o: Koordinata[]): Koordinata[] {
  if (o.length < 3) throw new NapakaUvoza('Območje mora imeti vsaj tri točke.')
  const a = o[0]!
  const b = o[o.length - 1]!
  return a[0] === b[0] && a[1] === b[1] ? o : [...o, a]
}

function izGeoJson(besedilo: string): VecPoligonov {
  const g = JSON.parse(besedilo) as {
    type: string
    features?: { geometry: unknown }[]
    geometry?: unknown
    coordinates?: unknown
  }
  const geometrije: { type: string; coordinates: unknown }[] = []
  const dodaj = (x: unknown) => x && geometrije.push(x as { type: string; coordinates: unknown })
  if (g.type === 'FeatureCollection') g.features?.forEach((f) => dodaj(f.geometry))
  else if (g.type === 'Feature') dodaj(g.geometry)
  else dodaj(g)
  const poligoni: Koordinata[][][] = []
  for (const geo of geometrije) {
    if (geo.type === 'Polygon') poligoni.push((geo.coordinates as Koordinata[][]).map(zapriObroc))
    else if (geo.type === 'MultiPolygon')
      for (const p of geo.coordinates as Koordinata[][][]) poligoni.push(p.map(zapriObroc))
    else if (geo.type === 'LineString') poligoni.push([zapriObroc(geo.coordinates as Koordinata[])])
  }
  if (!poligoni.length) throw new NapakaUvoza('V datoteki ni območja (Polygon ali MultiPolygon).')
  return { type: 'MultiPolygon', coordinates: poligoni }
}

function koordinateKml(niz: string): Koordinata[] {
  return niz
    .trim()
    .split(/\s+/)
    .map((t) => t.split(',').map(Number))
    .filter((t) => t.length >= 2 && t.every(Number.isFinite))
    .map((t) => [t[0]!, t[1]!] as Koordinata)
}

function izKml(dok: Document): VecPoligonov {
  const poligoni: Koordinata[][][] = []
  dok.querySelectorAll('Polygon').forEach((p) => {
    const zunanji = p.querySelector('outerBoundaryIs coordinates')?.textContent
    if (!zunanji) return
    const notranji = [...p.querySelectorAll('innerBoundaryIs coordinates')].map((c) =>
      zapriObroc(koordinateKml(c.textContent ?? '')),
    )
    poligoni.push([zapriObroc(koordinateKml(zunanji)), ...notranji])
  })
  if (!poligoni.length) {
    // včasih je meja shranjena kot zaprta črta
    dok.querySelectorAll('LineString coordinates, LinearRing coordinates').forEach((c) => {
      const t = koordinateKml(c.textContent ?? '')
      if (t.length >= 3) poligoni.push([zapriObroc(t)])
    })
  }
  if (!poligoni.length) throw new NapakaUvoza('V datoteki KML ni območja.')
  return { type: 'MultiPolygon', coordinates: poligoni }
}

function izGpx(dok: Document): VecPoligonov {
  const poligoni: Koordinata[][][] = []
  const zberi = (izbirnik: string) =>
    [...dok.querySelectorAll(izbirnik)].map(
      (t) => [Number(t.getAttribute('lon')), Number(t.getAttribute('lat'))] as Koordinata,
    )
  dok.querySelectorAll('trkseg, rte').forEach((seg) => {
    const t = [...seg.querySelectorAll('trkpt, rtept')].map(
      (p) => [Number(p.getAttribute('lon')), Number(p.getAttribute('lat'))] as Koordinata,
    )
    if (t.length >= 3) poligoni.push([zapriObroc(t)])
  })
  if (!poligoni.length) {
    const t = zberi('wpt')
    if (t.length >= 3) poligoni.push([zapriObroc(t)])
  }
  if (!poligoni.length) throw new NapakaUvoza('V datoteki GPX ni sledi z vsaj tremi točkami.')
  return { type: 'MultiPolygon', coordinates: poligoni }
}

/** Prebere območje iz besedila datoteke; vrsto ugotovi po končnici ali vsebini. */
export function preberiObmocje(ime: string, besedilo: string): VecPoligonov {
  const koncnica = ime.toLowerCase().split('.').pop()
  const zacetek = besedilo.trimStart()
  if (koncnica === 'geojson' || koncnica === 'json' || zacetek.startsWith('{')) {
    try {
      return izGeoJson(besedilo)
    } catch (e) {
      if (e instanceof NapakaUvoza) throw e
      throw new NapakaUvoza('Datoteke GeoJSON ni mogoče prebrati.')
    }
  }
  const dok = new DOMParser().parseFromString(besedilo, 'application/xml')
  if (dok.querySelector('parsererror'))
    throw new NapakaUvoza('Datoteke ni mogoče prebrati (podprti so GeoJSON, KML, GPX).')
  if (koncnica === 'gpx' || dok.documentElement.nodeName.toLowerCase() === 'gpx') return izGpx(dok)
  return izKml(dok)
}
