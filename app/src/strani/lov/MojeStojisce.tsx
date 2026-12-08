import { ArrowUp, Footprints } from 'lucide-react'
import { useMemo } from 'react'
import { stranNeba, oblikujRazdaljo } from '@/lib/geo'
import { mojeStojisce } from '@/lib/razporeditev'
import { opisPoti } from '@/karta/potiGonjacev'
import { latLngTocke } from '@/karta/sloji'
import type { Crta } from '@/lib/geo'
import { imeUdelezenca, useRazporeditev } from '@/podatki/lov'
import { Kartica } from '@/ui/Kartica'
import { useLovKontekst } from './Lov'

/** Kartica udeleženca: moje stojišče v vsakem objavljenem pogonu, soseda in nastavljač. */
export function MojeStojisce() {
  const { lov, pogoni, moja, udelezba } = useLovKontekst()
  const objavljeni = pogoni.filter((p) => p.razporeditev_objavljena)
  const razp = useRazporeditev(
    lov.id,
    objavljeni.map((p) => p.id),
  )
  const imena = useMemo(() => new Map(udelezba.map((u) => [u.id, imeUdelezenca(u)])), [udelezba])
  if (!moja || !objavljeni.length || !razp.data) return null

  const kartice = objavljeni.map((p) => {
    const st = p.stojisca.map((s) => ({
      id: s.id,
      oznaka: s.oznaka,
      polozaj: latLngTocke(s.polozaj),
      zaklenjeno_za: s.zaklenjeno_za,
    }))
    const vrstice = razp.data.filter((r) => r.pogon_id === p.id)
    const druga = vrstice.find((r) => r.udelezba_id === moja.id && !r.stojisce_pogona_id)
    return { pogon: p, moje: mojeStojisce(moja.id, st, vrstice, imena), druga }
  })
  if (!kartice.some((k) => k.moje || k.druga)) return null

  return (
    <Kartica className="overflow-hidden">
      <div className="bg-besedilo px-4 py-3 text-white sm:px-5">
        <div className="text-[13px] font-semibold uppercase tracking-wide text-white/70">Moje mesto</div>
      </div>
      <div className="divide-y divide-rob/60">
        {kartice.map(({ pogon, moje, druga }) => (
          <div key={pogon.id} className="p-4 sm:p-5">
            <div className="mb-3 text-sm font-bold text-sivo">{pogon.ime || `Pogon ${pogon.zap_st}`}</div>
            {moje ? (
              <div className="space-y-3">
                <div className="flex items-center gap-4">
                  <span className="relative grid h-14 w-14 place-items-center rounded-full bg-jaz text-2xl font-extrabold text-white shadow-[0_0_0_3px_#fff,0_2px_8px_rgba(0,0,0,.3)]">
                    {moje.stojisce.oznaka}
                  </span>
                  <div>
                    <div className="text-xl font-extrabold">Stojišče {moje.stojisce.oznaka}</div>
                    {moje.nastavljac && (
                      <div className="text-sm text-sivo">Nastavljač: {moje.nastavljac}</div>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['Levo', moje.levo, 'bg-levo'],
                      ['Desno', moje.desno, 'bg-desno'],
                    ] as const
                  ).map(([naziv, s, barva]) => (
                    <div key={naziv} className="flex items-center gap-2.5 rounded-xl bg-pesek-50 px-3 py-2.5">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white ${s ? barva : 'bg-pesek-400'}`}
                      >
                        {s?.oznaka ?? '–'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-bold">
                          {s ? `${naziv} ${oblikujRazdaljo(s.razdalja)}` : `${naziv}: nihče`}
                        </div>
                        <div className="truncate text-xs text-sivo">
                          {s ? `${s.ime ?? 'prosto'} · ${stranNeba(s.azimut)}` : 'konec linije'}
                        </div>
                      </div>
                      {s && (
                        <ArrowUp
                          size={18}
                          style={{ transform: `rotate(${s.azimut}deg)` }}
                          className="shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : druga ? (
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-gonjaci text-white">
                  <Footprints size={22} />
                </span>
                <div>
                  <div className="text-lg font-bold">
                    {druga.vloga === 'vodnik_psa' ? 'Vodnik psa' : 'Gonjač'}
                  </div>
                  <div className="text-sm text-sivo">
                    {(druga.pot as Crta | null)?.type === 'LineString'
                      ? `Tvoja pot: ${opisPoti(druga.pot as Crta)}`
                      : 'Pot ti še ni vrisana.'}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-sivo">V tem pogonu nisi razporejen.</p>
            )}
          </div>
        ))}
      </div>
    </Kartica>
  )
}
