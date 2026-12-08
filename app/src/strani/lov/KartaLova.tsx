import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { SlojPogona } from '@/karta/pogon'
import { RisbeNaKarti } from '@/karta/Risbe'
import { latLngTocke, SlojObmocja, SlojTock } from '@/karta/sloji'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { useLovisca } from '@/podatki/lovisce'
import { SlojZbora } from '@/teren/SlojiTerena'
import { useLovKontekst } from './Lov'

/** Karta lova za vse udeležence: pogoni, stojišča, zbor in risbe lova (z risanjem in merjenjem). */
export default function KartaLova() {
  const { lov, pogoni, moja, jeVodstvoLova, zaklenjen } = useLovKontekst()
  const { jeVodstvo } = useAktivnaLd()
  const lovisca = useLovisca(jeVodstvo || moja ? lov.ld_id : undefined)
  const meja = lovisca.data?.find((l) => l.id === lov.lovisce_id)?.meja ?? null
  const [izbran, nastaviIzbran] = useState<string | 'vsi'>('vsi')
  const vidni = izbran === 'vsi' ? pogoni : pogoni.filter((p) => p.id === izbran)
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
        <SlojObmocja geometrija={meja} prilagodi={!pogoni.some((p) => p.obmocje)} />
        {vidni.map((p) => (
          <SlojPogona
            key={p.id}
            obmocje={p.obmocje}
            potGonjacev={p.pot_gonjacev}
            smerGonje={p.smer_gonje}
            poudarjeno={izbran !== 'vsi'}
          />
        ))}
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
