// Sloji na karti, ki se izrišejo iz podatkov (meja, točke, poligoni).
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import type { Geometrija, LatLng, Tocka } from '@/lib/geo'
import { useKarta } from './Karta'
import { ikonaSkupine, ikonaZnacke, razberiRazred } from './oznake'
import { odmakniOdFiksnih, ZOOM_BLIZU, zdruziBliznje } from './zdruzevanje'

const zaLeaflet = (g: Geometrija) => L.geoJSON(g as GeoJSON.GeoJsonObject)

/** Meja (lovišča, revirja, pogona): poudarjen rob z mehko senco. */
export function SlojObmocja({
  geometrija,
  barva = '#ffffff',
  polnilo = 0,
  crtkano = false,
  prilagodi = false,
  debelina = 2.5,
}: {
  geometrija: Geometrija | null | undefined
  barva?: string
  polnilo?: number
  crtkano?: boolean
  prilagodi?: boolean
  debelina?: number
}) {
  const map = useKarta()
  useEffect(() => {
    if (!geometrija) return
    const senca = zaLeaflet(geometrija).setStyle({
      color: '#000',
      weight: debelina + 4,
      opacity: 0.35,
      fill: false,
      interactive: false,
      className: 'oz-rob-senca',
    })
    const crta = zaLeaflet(geometrija).setStyle({
      color: barva,
      weight: debelina,
      opacity: 0.95,
      dashArray: crtkano ? '6 7' : undefined,
      fillColor: barva,
      fillOpacity: polnilo,
      interactive: false,
    })
    senca.addTo(map)
    crta.addTo(map)
    if (prilagodi) map.fitBounds(crta.getBounds(), { padding: [30, 30], maxZoom: 16 })
    return () => {
      senca.remove()
      crta.remove()
    }
  }, [map, geometrija, barva, polnilo, crtkano, prilagodi, debelina])
  return null
}

export type OznakaTocke = {
  id: string
  polozaj: LatLng
  besedilo: string
  razred?: string
  naslov?: string
  /** Smer pogleda (azimut) za stožec pri stojišču. */
  smer?: number | null
  ime?: string | null
}

export function ikonaStojisca(
  besedilo: string,
  razred = '',
  dodatno: { smer?: number | null; ime?: string | null } = {},
): L.DivIcon {
  const { stanje, tip } = razberiRazred(razred)
  return ikonaZnacke(besedilo, { stanje, tip, ...dodatno })
}

/** Teh stojišč ne združujemo: moje, soseda in izbrano morajo biti vedno vidni posebej. */
const VEDNO_POSAMEZNO = new Set(['jaz', 'levo', 'desno', 'izbrano'])

/**
 * Točke (stojišča, preže …) kot okrogle značke s številko; klik sproži `ob`. Pod povečavo
 * ZOOM_BLIZU se bližnje oznake združijo v skupino s številom; klik nanjo približa njen obseg.
 */
export function SlojTock({
  tocke,
  ob,
  vlecljive = false,
  premik,
  zdruzi = true,
}: {
  tocke: OznakaTocke[]
  ob?: (id: string) => void
  vlecljive?: boolean
  premik?: (id: string, polozaj: LatLng) => void
  /** Združevanje bližnjih oznak v oddaljenem pogledu. */
  zdruzi?: boolean
}) {
  const map = useKarta()
  const obRef = useRef(ob)
  const premikRef = useRef(premik)
  obRef.current = ob
  premikRef.current = premik
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    const oznake = new Map<string, L.Marker>()
    const zdruzljive: OznakaTocke[] = []
    const fiksne: L.Marker[] = []
    for (const t of tocke) {
      const m = L.marker(t.polozaj, {
        icon: ikonaStojisca(t.besedilo, t.razred, { smer: t.smer, ime: t.ime }),
        draggable: vlecljive,
        zIndexOffset: 500,
        title: t.naslov ?? t.besedilo,
        keyboard: true,
      })
      m.on('click', () => obRef.current?.(t.id))
      m.on('dragend', () => {
        const p = m.getLatLng()
        premikRef.current?.(t.id, [p.lat, p.lng])
      })
      oznake.set(t.id, m)
      if (zdruzi && !VEDNO_POSAMEZNO.has(razberiRazred(t.razred).stanje)) zdruzljive.push(t)
      else {
        fiksne.push(m)
        skupina.addLayer(m)
      }
    }

    const zdruzene = L.layerGroup().addTo(skupina)
    const izrisi = () => {
      zdruzene.clearLayers()
      const z = map.getZoom()
      if (z >= ZOOM_BLIZU) {
        for (const t of zdruzljive) zdruzene.addLayer(oznake.get(t.id)!)
        return
      }
      const naZaslonu = (m: L.Marker) => map.project(m.getLatLng(), z)
      const skupine = odmakniOdFiksnih(
        zdruziBliznje(
          zdruzljive.map((t) => {
            const p = naZaslonu(oznake.get(t.id)!)
            return { id: t.id, x: p.x, y: p.y }
          }),
        ),
        fiksne.map(naZaslonu),
      )
      for (const g of skupine) {
        if (g.ids.length === 1) {
          zdruzene.addLayer(oznake.get(g.ids[0]!)!)
          continue
        }
        const obseg = L.latLngBounds(g.ids.map((id) => oznake.get(id)!.getLatLng()))
        const s = L.marker(map.unproject([g.x, g.y], z), {
          icon: ikonaSkupine(g.ids.length),
          zIndexOffset: 400,
          title: `${g.ids.length} oznak, približaj`,
          keyboard: true,
        })
        s.on('click', () => {
          const cilj = map.getBoundsZoom(obseg, false, L.point(60, 60))
          // vsaj en korak bliže in največ do posameznih oznak
          map.flyTo(obseg.getCenter(), Math.min(ZOOM_BLIZU, Math.max(map.getZoom() + 1, cilj)), {
            duration: 0.4,
          })
        })
        zdruzene.addLayer(s)
      }
    }
    map.on('zoomend', izrisi)
    izrisi()
    return () => {
      map.off('zoomend', izrisi)
      skupina.remove()
    }
  }, [map, tocke, vlecljive, zdruzi])
  return null
}

/** Klik na karto (npr. postavi novo točko). */
export function KlikNaKarto({ ob, kazalec = true }: { ob: (p: LatLng) => void; kazalec?: boolean }) {
  const map = useKarta()
  const obRef = useRef(ob)
  obRef.current = ob
  useEffect(() => {
    const f = (e: L.LeafletMouseEvent) => obRef.current([e.latlng.lat, e.latlng.lng])
    map.on('click', f)
    if (kazalec) map.getContainer().style.cursor = 'crosshair'
    return () => {
      map.off('click', f)
      map.getContainer().style.cursor = ''
    }
  }, [map, kazalec])
  return null
}

/** Točka iz GeoJSON v [lat, lng]. */
export function latLngTocke(t: Tocka): LatLng {
  return [t.coordinates[1], t.coordinates[0]]
}

/** Ob prvem izrisu prilagodi pogled geometriji (brez risanja). */
export function PrilagodiPogled({
  geometrija,
  maxZoom = 17,
}: {
  geometrija: Geometrija | null | undefined
  maxZoom?: number
}) {
  const map = useKarta()
  const kljuc = geometrija ? JSON.stringify(geometrija).length + ':' + geometrija.type : ''
  useEffect(() => {
    if (!geometrija) return
    const okvir = zaLeaflet(geometrija).getBounds()
    if (okvir.isValid()) map.fitBounds(okvir, { padding: [40, 40], maxZoom })
    // prilagodi le, ko se spremeni geometrija (ne ob vsakem izrisu)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, kljuc, maxZoom])
  return null
}
