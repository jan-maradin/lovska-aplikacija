// Poti gonjačev in vodnikov psov: vsak hodi po svoji poti. Moja je poudarjena, ostale tanjše z imenom.
import L from 'leaflet'
import { useEffect } from 'react'
import { azimut, dolzina, minuteHoje, oblikujRazdaljo, vLatLng, type Crta, type LatLng } from '@/lib/geo'
import { useKarta } from './Karta'

export type PotGonjaca = { id: string; ime: string; pot: Crta; vodnikPsa?: boolean; jaz?: boolean }

const ORANZNA = '#ff6b1a'
const RJAVA = '#8a3a0c'

function puscica(p: LatLng, kot: number, barva: string, velikost: number) {
  return L.marker(p, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: '',
      iconSize: [velikost, velikost],
      iconAnchor: [velikost / 2, velikost / 2],
      html: `<svg viewBox="0 0 14 14" width="${velikost}" height="${velikost}" style="transform:rotate(${kot}deg)"><path d="M7 2 L12 11 L7 8.5 L2 11 Z" fill="#fff" stroke="${barva}" stroke-width="2" stroke-linejoin="round"/></svg>`,
    }),
  })
}

function znacka(p: LatLng, besedilo: string, barva: string) {
  return L.marker(p, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: '',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      html: `<div style="display:grid;place-items:center;width:22px;height:22px;border-radius:9999px;background:${barva};color:#fff;font:800 11px system-ui;box-shadow:0 0 0 2px #fff,0 2px 5px rgba(0,0,0,.4)">${besedilo}</div>`,
    }),
  })
}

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
      L.polyline(t, {
        color: '#000',
        weight: poudarjena ? 8 : 5,
        opacity: poudarjena ? 0.25 : 0.15,
        lineCap: 'round',
        interactive: false,
      }).addTo(skupina)
      const crta = L.polyline(t, {
        color: barva,
        weight: p.jaz ? 5 : poudarjena ? 3.5 : 2.5,
        opacity: poudarjena ? 1 : 0.7,
        dashArray: poudarjena ? undefined : '6 6',
        lineCap: 'round',
        lineJoin: 'round',
      })
        .bindTooltip(`${p.ime} · ${opisPoti(p.pot)}`, { className: 'oznaka', sticky: true })
        .addTo(skupina)
      if (ob) crta.on('click', () => ob(p.id))
      const korak = Math.max(3, Math.floor(t.length / (p.jaz ? 6 : 3)))
      for (let i = Math.floor(korak / 2); i < t.length - 1; i += korak)
        puscica(t[i]!, azimut(t[i]!, t[i + 1]!), barva, p.jaz ? 16 : 12).addTo(skupina)
      if (poudarjena) {
        znacka(t[0]!, 'Z', barva).addTo(skupina)
        znacka(t[t.length - 1]!, 'K', '#1d2320').addTo(skupina)
      }
    }
    return () => {
      skupina.remove()
    }
  }, [map, poti, ob])
  return null
}
