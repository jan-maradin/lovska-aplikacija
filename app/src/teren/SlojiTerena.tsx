import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { useKarta } from '@/karta/Karta'
import { crtaSHalom, ikonaPina, ikonaPolozaja } from '@/karta/oznake'
import { ikonaStojisca } from '@/karta/sloji'
import { oblikujRazdaljo, razdalja, type LatLng } from '@/lib/geo'
import type { Polozaj } from './useGps'

export type StojisceTerena = {
  id: string
  oznaka: string
  polozaj: LatLng
  razred: '' | 'jaz' | 'levo' | 'desno'
  ime?: string | null
  /** Smer pogleda proti pogonu (stožec pri stojišču). */
  smer?: number | null
}

/** Stojišča pogona z mano in sosedoma ter črtkanimi povezavami z razdaljami (kot v demu). */
export function SlojStojiscTerena({
  stojisca,
  izberi,
  kljucPogleda,
  dodatno = [],
  odmikSpodaj = 160,
}: {
  stojisca: StojisceTerena[]
  izberi: (id: string) => void
  /** Ko se ključ spremeni (drug pogon ali stojišče), se pogled prilagodi. */
  kljucPogleda: string
  /** Dodatne točke, ki morajo biti v pogledu (npr. moja pot gonjača). */
  dodatno?: readonly LatLng[]
  /** Višina spodnje plošče v px, da stojišča v začetnem pogledu niso pod njo. */
  odmikSpodaj?: number
}) {
  const map = useKarta()
  const zadnjiKljuc = useRef<string | null>(null)
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    const jaz = stojisca.find((s) => s.razred === 'jaz')
    for (const s of stojisca) {
      if (jaz && (s.razred === 'levo' || s.razred === 'desno')) {
        // nevtralna pikčasta črta: barve so rezervirane za moje stojišče (rdeča) in mojo pot (modra)
        crtaSHalom([jaz.polozaj, s.polozaj], { barva: '#1d2320', debelina: 2.2, crtkano: '.1 6' })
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
        // ime ob znački le pri meni in sosedih (da karta ostane pregledna)
        icon: ikonaStojisca(s.oznaka, s.razred, { smer: s.smer, ime: s.razred ? s.ime : null }),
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
      map.fitBounds(okvir.pad(dodatno.length ? 0.15 : 0.6), {
        maxZoom: 18,
        paddingBottomRight: [0, odmikSpodaj],
      })
    }
    return () => {
      skupina.remove()
    }
  }, [map, stojisca, izberi, kljucPogleda, dodatno, odmikSpodaj])
  return null
}

export function SlojZbora({ tocka }: { tocka: LatLng | null }) {
  const map = useKarta()
  useEffect(() => {
    if (!tocka) return
    const m = L.marker(tocka, {
      icon: ikonaPina('zbiralisce', 'Zbor'),
      title: 'Zbor',
      zIndexOffset: 800,
    }).addTo(map)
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
      crtaSHalom([polozaj.tocka, cilj], { barva: '#0a84ff', debelina: 4, crtkano: '1 9', tok: true }).addTo(
        skupina,
      )
    L.circle(polozaj.tocka, {
      radius: polozaj.natancnost,
      color: '#0a84ff',
      weight: 1,
      opacity: 0.5,
      fillOpacity: 0.1,
      interactive: false,
    }).addTo(skupina)
    L.marker(polozaj.tocka, {
      icon: ikonaPolozaja(),
      interactive: false,
      zIndexOffset: 2000,
    }).addTo(skupina)
    return () => {
      skupina.remove()
    }
  }, [map, polozaj, cilj])
  return null
}
