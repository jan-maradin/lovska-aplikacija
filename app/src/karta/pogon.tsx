// Izris pogona: območje z napisom, skupna pot gonje (tok v smeri hoje) in smer gonje.
import L from 'leaflet'
import { useEffect } from 'react'
import { azimut, vLatLng, type Crta, type Poligon, type VecCrt } from '@/lib/geo'
import { useKarta } from './Karta'
import { crtaSHalom, ikonaNapisaObmocja, ikonaPuscice } from './oznake'

const ORANZNA = '#ff6b1a'

export function SlojPogona({
  obmocje,
  potGonjacev,
  smerGonje,
  poudarjeno = true,
  napis,
}: {
  obmocje: Poligon | null
  potGonjacev: VecCrt | null
  smerGonje: Crta | null
  poudarjeno?: boolean
  /** Napis na sredini območja (npr. »Pogon 1«). */
  napis?: string
}) {
  const map = useKarta()
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    if (obmocje) {
      const obroci = obmocje.coordinates.map((o) => o.map(vLatLng))
      L.polygon(obroci, {
        stroke: false,
        fillColor: ORANZNA,
        fillOpacity: poudarjeno ? 0.12 : 0.05,
        interactive: false,
      }).addTo(skupina)
      L.polygon(obroci, {
        color: '#fff',
        weight: poudarjeno ? 5 : 3,
        opacity: 0.55,
        fill: false,
        interactive: false,
      }).addTo(skupina)
      L.polygon(obroci, {
        color: ORANZNA,
        weight: poudarjeno ? 2.5 : 1.5,
        opacity: poudarjeno ? 1 : 0.6,
        dashArray: '8 6',
        fill: false,
        interactive: false,
      }).addTo(skupina)
      if (napis && poudarjeno) {
        const c = L.polygon(obroci).getBounds().getCenter()
        L.marker(c, { icon: ikonaNapisaObmocja(napis, ORANZNA), interactive: false, keyboard: false }).addTo(
          skupina,
        )
      }
    }
    for (const crta of potGonjacev?.coordinates ?? []) {
      const t = crta.map(vLatLng)
      crtaSHalom(t, { barva: ORANZNA, debelina: poudarjeno ? 4 : 3, tok: poudarjeno }).addTo(skupina)
      const korak = Math.max(3, Math.floor(t.length / 4))
      for (let i = Math.floor(korak / 2); i < t.length - 1; i += korak)
        L.marker(t[i]!, {
          icon: ikonaPuscice(azimut(t[i]!, t[i + 1]!), ORANZNA),
          interactive: false,
          keyboard: false,
        }).addTo(skupina)
    }
    if (smerGonje && smerGonje.coordinates.length >= 2) {
      const t = smerGonje.coordinates.map(vLatLng)
      L.polyline(t, {
        color: ORANZNA,
        weight: 16,
        opacity: 0.18,
        lineCap: 'round',
        interactive: false,
      }).addTo(skupina)
      L.polyline(t, {
        color: ORANZNA,
        weight: 3,
        opacity: 0.9,
        dashArray: '2 9',
        lineCap: 'round',
        interactive: false,
      }).addTo(skupina)
      L.marker(t[t.length - 1]!, {
        icon: ikonaPuscice(azimut(t[t.length - 2]!, t[t.length - 1]!), ORANZNA, 32),
        interactive: false,
        keyboard: false,
      }).addTo(skupina)
    }
    return () => {
      skupina.remove()
    }
  }, [map, obmocje, potGonjacev, smerGonje, poudarjeno, napis])
  return null
}
