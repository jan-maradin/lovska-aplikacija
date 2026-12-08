// Izris pogona: območje z napisom, skupna pot gonjačev (šibrone v smeri hoje) in smer gonje (široka puščica).
import L from 'leaflet'
import { useEffect } from 'react'
import { vLatLng, type Crta, type Poligon, type VecCrt } from '@/lib/geo'
import { useKarta } from './Karta'
import { ikonaKoncaPoti, ikonaNapisaObmocja, potNaKarti, puscicaGonje } from './oznake'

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
    // smer gonje pod potjo: široka puščica, ki ne prekrije stojišč in poti
    if (smerGonje && smerGonje.coordinates.length >= 2)
      puscicaGonje(smerGonje.coordinates.map(vLatLng), ORANZNA, poudarjeno).addTo(skupina)
    for (const crta of potGonjacev?.coordinates ?? []) {
      const t = crta.map(vLatLng)
      if (t.length < 2) continue
      potNaKarti(t, { barva: ORANZNA, debelina: poudarjeno ? 7 : 4, prosojnost: poudarjeno ? 1 : 0.7 }).addTo(
        skupina,
      )
      if (poudarjeno) {
        L.marker(t[0]!, {
          icon: ikonaKoncaPoti('zacetek', ORANZNA),
          keyboard: false,
          title: 'Začetek gonje',
        }).addTo(skupina)
        L.marker(t[t.length - 1]!, {
          icon: ikonaKoncaPoti('konec', ORANZNA),
          keyboard: false,
          title: 'Konec gonje',
        }).addTo(skupina)
      }
    }
    return () => {
      skupina.remove()
    }
  }, [map, obmocje, potGonjacev, smerGonje, poudarjeno, napis])
  return null
}
