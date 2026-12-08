import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { SlojPogona } from '@/karta/pogon'
import { SlojPotiGonjacev, type PotGonjaca } from '@/karta/potiGonjacev'
import { RisbeNaKarti } from '@/karta/Risbe'
import { latLngTocke, PrilagodiPogled, SlojObmocja, SlojTock } from '@/karta/sloji'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { imeUdelezenca, useRazporeditev } from '@/podatki/lov'
import { useLovisca } from '@/podatki/lovisce'
import type { Crta } from '@/lib/geo'
import { SlojZbora } from '@/teren/SlojiTerena'
import { useLovKontekst } from './Lov'

/** Karta lova za vse udeležence: pogoni, stojišča, zbor in risbe lova (z risanjem in merjenjem). */
export default function KartaLova() {
  const { lov, pogoni, moja, udelezba, jeVodstvoLova, zaklenjen } = useLovKontekst()
  const { jeVodstvo } = useAktivnaLd()
  const lovisca = useLovisca(jeVodstvo || moja ? lov.ld_id : undefined)
  const meja = lovisca.data?.find((l) => l.id === lov.lovisce_id)?.meja ?? null
  const [izbran, nastaviIzbran] = useState<string | 'vsi'>('vsi')
  const vidni = izbran === 'vsi' ? pogoni : pogoni.filter((p) => p.id === izbran)
  const razp = useRazporeditev(
    lov.id,
    pogoni.map((p) => p.id),
  )
  const poti = useMemo<PotGonjaca[]>(() => {
    const imena = new Map(udelezba.map((u) => [u.id, imeUdelezenca(u)]))
    const vidniId = new Set(vidni.map((p) => p.id))
    return (razp.data ?? [])
      .filter((r) => vidniId.has(r.pogon_id) && (r.pot as Crta | null)?.type === 'LineString')
      .map((r) => ({
        id: r.id,
        ime: imena.get(r.udelezba_id) ?? '',
        pot: r.pot as Crta,
        vodnikPsa: r.vloga === 'vodnik_psa',
        jaz: r.udelezba_id === moja?.id,
      }))
  }, [razp.data, vidni, udelezba, moja?.id])
  // pogled: stojišča in poti gonjačev vidnih pogonov (če pogon nima vrisanega območja)
  const okvirLova = useMemo(() => {
    const t: [number, number][] = [
      ...vidni.flatMap((p) => p.stojisca.map((s) => s.polozaj.coordinates.slice(0, 2) as [number, number])),
      ...poti.flatMap((p) => p.pot.coordinates.map((k) => k.slice(0, 2) as [number, number])),
    ]
    return t.length > 1 ? ({ type: 'LineString', coordinates: t } as Crta) : null
  }, [vidni, poti])
  const oznake = useMemo(
    () =>
      vidni.flatMap((p) =>
        p.stojisca.map((s) => ({ id: s.id, polozaj: latLngTocke(s.polozaj), besedilo: s.oznaka })),
      ),
    [vidni],
  )

  return (
    <div className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-2xl sm:border sm:border-rob/70 sm:shadow-kartica">
      <Karta className="h-[calc(100dvh-260px)] min-h-[440px]">
        <SlojObmocja geometrija={meja} prilagodi={!okvirLova} />
        <PrilagodiPogled geometrija={okvirLova} maxZoom={17} />
        {vidni.map((p) => (
          <SlojPogona
            key={p.id}
            obmocje={p.obmocje}
            potGonjacev={p.pot_gonjacev}
            smerGonje={p.smer_gonje}
            poudarjeno={izbran !== 'vsi'}
          />
        ))}
        <SlojPotiGonjacev poti={poti} />
        <SlojTock tocke={oznake} />
        <SlojZbora tocka={lov.zbor_kraj ? latLngTocke(lov.zbor_kraj) : null} />
        <RisbeNaKarti cilj={{ lov_id: lov.id }} lahkoRise={!!moja && !zaklenjen} jeVodstvo={jeVodstvoLova} />
      </Karta>
      {pogoni.length > 1 && (
        <div className="absolute left-3 top-3 z-[1000] flex rounded-xl bg-white p-1 shadow-senca">
          {[{ id: 'vsi', oznaka: 'Vsi' }, ...pogoni.map((p) => ({ id: p.id, oznaka: String(p.zap_st) }))].map(
            (p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => nastaviIzbran(p.id)}
                className={clsx(
                  'h-8 min-w-[36px] rounded-lg px-2 text-[13px] font-bold',
                  izbran === p.id ? 'bg-besedilo text-white' : 'text-sivo',
                )}
              >
                {p.oznaka}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
