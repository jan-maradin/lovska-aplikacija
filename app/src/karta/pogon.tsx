// Izris pogona na karti: območje, pot gonjačev s puščicami smeri, smer gonje.
import L from 'leaflet'
import { useEffect } from 'react'
import { azimut, vLatLng, type Crta, type LatLng, type Poligon, type VecCrt } from '@/lib/geo'
import { useKarta } from './Karta'

const ORANZNA = '#ff6b1a'

function puscica(p: LatLng, kot: number, velikost = 14): L.Marker {
  return L.marker(p, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: '',
      iconSize: [velikost, velikost],
      iconAnchor: [velikost / 2, velikost / 2],
      html: `<svg viewBox="0 0 14 14" width="${velikost}" height="${velikost}" style="transform:rotate(${kot}deg)"><path d="M7 2 L12 11 L7 8.5 L2 11 Z" fill="#fff" stroke="${ORANZNA}" stroke-width="2" stroke-linejoin="round"/></svg>`,
    }),
  })
}

export function SlojPogona({
  obmocje,
  potGonjacev,
  smerGonje,
  poudarjeno = true,
}: {
  obmocje: Poligon | null
  potGonjacev: VecCrt | null
  smerGonje: Crta | null
  poudarjeno?: boolean
}) {
  const map = useKarta()
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    if (obmocje) {
      L.polygon(
        obmocje.coordinates.map((o) => o.map(vLatLng)),
        {
          color: ORANZNA,
          weight: poudarjeno ? 2 : 1,
          opacity: poudarjeno ? 0.9 : 0.5,
          dashArray: '4 6',
          fillOpacity: poudarjeno ? 0.1 : 0.04,
          interactive: false,
        },
      ).addTo(skupina)
    }
    for (const crta of potGonjacev?.coordinates ?? []) {
      const t = crta.map(vLatLng)
      L.polyline(t, { color: '#000', weight: 7, opacity: 0.25, lineCap: 'round', interactive: false }).addTo(
        skupina,
      )
      L.polyline(t, {
        color: ORANZNA,
        weight: 3.5,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(skupina)
      const korak = Math.max(3, Math.floor(t.length / 4))
      for (let i = Math.floor(korak / 2); i < t.length - 1; i += korak)
        puscica(t[i]!, azimut(t[i]!, t[i + 1]!)).addTo(skupina)
    }
    if (smerGonje && smerGonje.coordinates.length >= 2) {
      const t = smerGonje.coordinates.map(vLatLng)
      L.polyline(t, {
        color: ORANZNA,
        weight: 5,
        opacity: 0.85,
        dashArray: '1 10',
        lineCap: 'round',
        interactive: false,
      }).addTo(skupina)
      puscica(t[t.length - 1]!, azimut(t[t.length - 2]!, t[t.length - 1]!), 26).addTo(skupina)
    }
    return () => {
      skupina.remove()
    }
  }, [map, obmocje, potGonjacev, smerGonje, poudarjeno])
  return null
}
