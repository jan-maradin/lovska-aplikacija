import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { useKarta } from '@/karta/Karta'
import { ikonaStojisca } from '@/karta/sloji'
import { oblikujRazdaljo, razdalja, type LatLng } from '@/lib/geo'
import type { Polozaj } from './useGps'

export type StojisceTerena = {
  id: string
  oznaka: string
  polozaj: LatLng
  razred: '' | 'jaz' | 'levo' | 'desno'
  ime?: string | null
}

const ZBIR = `<div class="zbir-pin"><svg viewBox="0 0 38 46"><path class="pin" d="M19 45 C19 45 3 28 3 18 A16 16 0 0 1 35 18 C35 28 19 45 19 45 Z"/><path class="zastava" d="M14 9 V28 M14 10 H26 L23 14.5 L26 19 H14"/></svg></div>`

/** Stojišča pogona z mano in sosedoma ter črtkanimi povezavami z razdaljami (kot v demu). */
export function SlojStojiscTerena({
  stojisca,
  izberi,
  kljucPogleda,
  dodatno = [],
}: {
  stojisca: StojisceTerena[]
  izberi: (id: string) => void
  /** Ko se ključ spremeni (drug pogon ali stojišče), se pogled prilagodi. */
  kljucPogleda: string
  /** Dodatne točke, ki morajo biti v pogledu (npr. moja pot gonjača). */
  dodatno?: readonly LatLng[]
}) {
  const map = useKarta()
  const zadnjiKljuc = useRef<string | null>(null)
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    const jaz = stojisca.find((s) => s.razred === 'jaz')
    for (const s of stojisca) {
      if (jaz && (s.razred === 'levo' || s.razred === 'desno')) {
        const barva = s.razred === 'levo' ? '#1f6fd1' : '#7b3fc4'
        L.polyline([jaz.polozaj, s.polozaj], {
          color: '#fff',
          weight: 5,
          opacity: 0.8,
          lineCap: 'round',
          interactive: false,
        }).addTo(skupina)
        L.polyline([jaz.polozaj, s.polozaj], {
          color: barva,
          weight: 2.5,
          dashArray: '2 6',
          lineCap: 'round',
          interactive: false,
        })
          .bindTooltip(oblikujRazdaljo(razdalja(jaz.polozaj, s.polozaj)), {
            permanent: true,
            direction: 'center',
            className: 'razdalja',
          })
          .addTo(skupina)
      }
    }
    for (const s of stojisca)
      L.marker(s.polozaj, {
        icon: ikonaStojisca(s.oznaka, s.razred),
        zIndexOffset: s.razred === 'jaz' ? 1000 : 500,
        title: s.ime ?? `Stojišče ${s.oznaka}`,
      })
        .on('click', () => izberi(s.id))
        .addTo(skupina)
    if (zadnjiKljuc.current !== kljucPogleda && stojisca.length) {
      zadnjiKljuc.current = kljucPogleda
      const okvir = L.latLngBounds([
        ...(jaz ? stojisca.filter((s) => s.razred).map((s) => s.polozaj) : stojisca.map((s) => s.polozaj)),
        ...dodatno,
      ])
      map.fitBounds(okvir.pad(dodatno.length ? 0.15 : 0.6), { maxZoom: 18, paddingBottomRight: [0, 160] })
    }
    return () => {
      skupina.remove()
    }
  }, [map, stojisca, izberi, kljucPogleda, dodatno])
  return null
}

export function SlojZbora({ tocka }: { tocka: LatLng | null }) {
  const map = useKarta()
  useEffect(() => {
    if (!tocka) return
    const m = L.marker(tocka, {
      icon: L.divIcon({ className: '', iconSize: [30, 38], iconAnchor: [15, 37], html: ZBIR }),
      title: 'Zbor',
    })
      .bindTooltip('Zbor', { permanent: true, direction: 'right', className: 'oznaka', offset: [12, -19] })
      .addTo(map)
    return () => {
      m.remove()
    }
  }, [map, tocka])
  return null
}

/** Moj položaj (modra pika s krogom natančnosti) in črta do mojega stojišča. */
export function SlojPolozaja({ polozaj, cilj }: { polozaj: Polozaj | null; cilj: LatLng | null }) {
  const map = useKarta()
  useEffect(() => {
    if (!polozaj) return
    const skupina = L.layerGroup().addTo(map)
    if (cilj)
      L.polyline([polozaj.tocka, cilj], {
        color: '#0a84ff',
        weight: 4,
        dashArray: '1 8',
        lineCap: 'round',
        opacity: 0.9,
        interactive: false,
      }).addTo(skupina)
    L.circle(polozaj.tocka, {
      radius: polozaj.natancnost,
      color: '#0a84ff',
      weight: 1,
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(skupina)
    L.marker(polozaj.tocka, {
      icon: L.divIcon({
        className: '',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        html: '<div class="jaz-tocka"></div>',
      }),
      interactive: false,
    }).addTo(skupina)
    return () => {
      skupina.remove()
    }
  }, [map, polozaj, cilj])
  return null
}
