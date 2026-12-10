// Poti gonjačev in vodnikov psov: vsak hodi po svoji poti. Moja je poudarjena (debelejša, šibrone
// v smeri hoje, začetek in konec), ostale tanjše in prosojnejše, z imenom v oblačku.
import L from 'leaflet'
import { useEffect } from 'react'
import { dolzina, minuteHoje, oblikujRazdaljo, vLatLng, type Crta } from '@/lib/geo'
import { useKarta } from './Karta'
import { besediloOblacka, ikonaKoncaPoti, potNaKarti } from './oznake'

export type PotGonjaca = { id: string; ime: string; pot: Crta; vodnikPsa?: boolean; jaz?: boolean }

const ORANZNA = '#ff6b1a'
const RJAVA = '#a0521c'

export function opisPoti(pot: Crta): string {
  const m = dolzina(pot.coordinates.map(vLatLng))
  return `${oblikujRazdaljo(m)} · ~${minuteHoje(m)} min`
}

export function SlojPotiGonjacev({ poti, ob }: { poti: PotGonjaca[]; ob?: (id: string) => void }) {
  const map = useKarta()
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    const imaMojo = poti.some((p) => p.jaz)
    // najprej ostale, nazadnje moja (da je na vrhu)
    for (const p of [...poti].sort((a, b) => Number(!!a.jaz) - Number(!!b.jaz))) {
      const t = p.pot.coordinates.map(vLatLng)
      if (t.length < 2) continue
      const barva = p.vodnikPsa ? RJAVA : ORANZNA
      const poudarjena = p.jaz || !imaMojo
      const crta = potNaKarti(t, {
        barva,
        debelina: p.jaz ? 7 : poudarjena ? 5.5 : 4,
        prosojnost: poudarjena ? 1 : 0.62,
        interaktivna: true,
        razmik: poudarjena ? 72 : 120,
      })
        .bindTooltip(besediloOblacka(`${p.ime} · ${opisPoti(p.pot)}`), { className: 'oznaka', sticky: true })
        .addTo(skupina)
      if (ob) crta.on('click', () => ob(p.id))
      if (poudarjena) {
        L.marker(t[0]!, {
          icon: ikonaKoncaPoti('zacetek', barva),
          keyboard: false,
          title: `Začetek poti: ${p.ime}`,
        }).addTo(skupina)
        L.marker(t[t.length - 1]!, {
          icon: ikonaKoncaPoti('konec', barva),
          keyboard: false,
          title: `Konec poti: ${p.ime}`,
        }).addTo(skupina)
      }
    }
    return () => {
      skupina.remove()
    }
  }, [map, poti, ob])
  return null
}
