// Poti gonjačev in vodnikov psov: vsak hodi po svoji poti. Moja je poudarjena (tok v smeri hoje,
// začetek in konec), ostale tanjše in črtkane, z imenom v oblačku.
import L from 'leaflet'
import { useEffect } from 'react'
import { azimut, dolzina, minuteHoje, oblikujRazdaljo, vLatLng, type Crta } from '@/lib/geo'
import { useKarta } from './Karta'
import { crtaSHalom, ikonaKoncaPoti, ikonaPuscice } from './oznake'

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
      const crta = crtaSHalom(t, {
        barva,
        debelina: p.jaz ? 5.5 : poudarjena ? 4 : 3,
        prosojnost: poudarjena ? 1 : 0.75,
        crtkano: poudarjena ? undefined : '7 7',
        tok: poudarjena,
        interaktivna: true,
      })
        .bindTooltip(`${p.ime} · ${opisPoti(p.pot)}`, { className: 'oznaka', sticky: true })
        .addTo(skupina)
      if (ob) crta.on('click', () => ob(p.id))
      const korak = Math.max(3, Math.floor(t.length / (p.jaz ? 6 : 3)))
      for (let i = Math.floor(korak / 2); i < t.length - 1; i += korak)
        L.marker(t[i]!, {
          icon: ikonaPuscice(azimut(t[i]!, t[i + 1]!), barva, p.jaz ? 20 : 15),
          interactive: false,
          keyboard: false,
        }).addTo(skupina)
      if (poudarjena) {
        L.marker(t[0]!, {
          icon: ikonaKoncaPoti('zacetek', barva),
          keyboard: false,
          title: `Začetek poti: ${p.ime}`,
        }).addTo(skupina)
        L.marker(t[t.length - 1]!, {
          icon: ikonaKoncaPoti('konec', '#1d2320'),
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
