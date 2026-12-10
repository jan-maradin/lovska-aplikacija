// Izris pogona: območje z napisom, skupna pot gonjačev (šibrone v smeri hoje) in smer gonje (široka puščica).
import L from 'leaflet'
import { useEffect } from 'react'
import { vLatLng, type Crta, type Poligon, type VecCrt } from '@/lib/geo'
import { useKarta } from './Karta'
import { ikonaKoncaPoti, ikonaNapisaObmocja, odtenek, potNaKarti, puscicaGonje } from './oznake'

const ORANZNA = '#ff6b1a'
/** Pravokotnik čez ves svet: zunanji obroč maske, pogon je luknja v njem. */
const SVET: L.LatLngTuple[] = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
]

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
      const rob = (o: L.PolylineOptions) =>
        L.polygon(obroci, { fill: false, interactive: false, lineJoin: 'round', ...o }).addTo(skupina)
      if (poudarjeno) {
        // maska: okolica zatemnjena z mehkim prehodom, pogon ostane v izvirnih barvah podlage
        L.polygon([SVET, obroci[0]!], {
          stroke: false,
          fillColor: '#07100b',
          fillOpacity: 0.4,
          interactive: false,
          className: 'oz-maska',
        }).addTo(skupina)
        // rob dvignjen nad karto: sij, senca navzven, bel rob, temnejši rob, oranžna sredina
        rob({ color: ORANZNA, weight: 16, opacity: 0.2, className: 'oz-rob-sij' })
        rob({ color: '#000', weight: 7, opacity: 0.5, className: 'oz-rob-senca' })
        rob({ color: '#fff', weight: 5, opacity: 1 })
        rob({ color: odtenek(ORANZNA, -0.25), weight: 3, opacity: 1 })
        rob({ color: ORANZNA, weight: 1.6, opacity: 1 })
      } else {
        rob({ color: '#fff', weight: 3, opacity: 0.55 })
        rob({ color: ORANZNA, weight: 1.5, opacity: 0.7, dashArray: '8 6' })
      }
      if (napis && poudarjeno) {
        // napis nad najsevernejšo točko roba, da ne prekrije stojišč v pogonu
        const vrh = obroci[0]!.reduce((a, b) => (b[0] > a[0] ? b : a))
        L.marker(vrh, {
          icon: ikonaNapisaObmocja(napis, ORANZNA),
          interactive: false,
          keyboard: false,
        }).addTo(skupina)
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
