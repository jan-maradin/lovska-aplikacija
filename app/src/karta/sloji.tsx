// Sloji na karti, ki se izrišejo iz podatkov (meja, točke, poligoni).
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import type { Geometrija, LatLng, Tocka } from '@/lib/geo'
import { useKarta } from './Karta'
import { ikonaZnacke, razberiRazred } from './oznake'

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

/** Točke (stojišča, preže …) kot okrogle značke s številko; klik sproži `ob`. */
export function SlojTock({
  tocke,
  ob,
  vlecljive = false,
  premik,
}: {
  tocke: OznakaTocke[]
  ob?: (id: string) => void
  vlecljive?: boolean
  premik?: (id: string, polozaj: LatLng) => void
}) {
  const map = useKarta()
  const obRef = useRef(ob)
  const premikRef = useRef(premik)
  obRef.current = ob
  premikRef.current = premik
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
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
      skupina.addLayer(m)
    }
    return () => {
      skupina.remove()
    }
  }, [map, tocke, vlecljive])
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
