import { clsx } from 'clsx'
import { ArrowUp, ChevronDown, ChevronUp, Navigation } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { minuteHoje, oblikujRazdaljo, stranNeba, type Sosed } from '@/lib/geo'
import { odlocitevPotega, stanjeNavigacije } from './plosca'
import type { StanjeGps } from './useGps'

const BARVA_LEVO = '#1f6fd1'
const BARVA_DESNO = '#7b3fc4'

/** Cilj navigacije: razdalja in smer od mene (null brez GPS). */
export type CiljNavigacije = { razdalja: number | null; smer: number | null }

export type VsebinaPlosce =
  | {
      vrsta: 'stojisce'
      oznaka: string
      predogled: boolean
      nastavljac: string | null
      levo: Sosed | null
      desno: Sosed | null
      /** Ime udeleženca na stojišču (undefined = prosto). */
      imeNa: (stojisceId: string) => string | undefined
      cilj: CiljNavigacije
    }
  | {
      vrsta: 'gonja'
      vodnikPsa: boolean
      /** Opis moje poti, null če mi je vodja še ni vrisal. */
      opisPoti: string | null
      naPoti: boolean
      odPoti: number | null
      cilj: CiljNavigacije
    }
  | {
      vrsta: 'nerazporejen'
      objavljena: boolean
      linija: { id: string; oznaka: string }[]
      izberi: (id: string) => void
    }

/**
 * Spodnja plošča terena. Strnjena kaže le bistvo (soseda, razdalja, smer), razprta še imena,
 * stran neba, nastavljača in čas hoje. Karta se umika le strnjeni višini (`obVisini`),
 * razprta plošča karto prekrije, da kamera ne skače.
 */
export function PloscaTerena({
  vsebina,
  gps,
  obVisini,
}: {
  vsebina: VsebinaPlosce
  gps: StanjeGps
  /** Višina strnjenega dela v px (brez varnega roba spodaj). */
  obVisini: (px: number) => void
}) {
  const [razprto, nastaviRazprto] = useState(false)
  const strnjeno = useRef<HTMLDivElement>(null)
  const zacetekPotega = useRef<number | null>(null)
  const bilPoteg = useRef(false)

  useLayoutEffect(() => {
    const el = strnjeno.current
    if (!el) return
    // + zgornji in spodnji odmik plošče (pt-2, pb-3 brez varnega roba)
    const sporoci = () => obVisini(Math.round(el.getBoundingClientRect().height) + 20)
    sporoci()
    const opazovalec = new ResizeObserver(sporoci)
    opazovalec.observe(el)
    return () => opazovalec.disconnect()
  }, [obVisini])

  const ime =
    vsebina.vrsta === 'stojisce'
      ? `${vsebina.predogled ? 'Stojišče' : 'Tvoje stojišče'} ${vsebina.oznaka}${vsebina.predogled ? ' (predogled)' : ''}`
      : vsebina.vrsta === 'gonja'
        ? vsebina.vodnikPsa
          ? 'V tem pogonu si vodnik psa'
          : 'V tem pogonu si gonjač'
        : null
  const imaPodrobnosti = vsebina.vrsta !== 'nerazporejen'

  return (
    <div className="absolute inset-x-0 bottom-0 z-[1000] mx-auto max-w-[520px] rounded-t-[18px] bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 shadow-plosca">
      <div ref={strnjeno} className="space-y-1.5">
        {imaPodrobnosti && (
          <button
            type="button"
            aria-expanded={razprto}
            aria-label={razprto ? 'Skrij podrobnosti' : 'Pokaži podrobnosti'}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId)
              zacetekPotega.current = e.clientY
              bilPoteg.current = false
            }}
            onPointerUp={(e) => {
              if (zacetekPotega.current === null) return
              const odlocitev = odlocitevPotega(e.clientY - zacetekPotega.current)
              zacetekPotega.current = null
              if (odlocitev !== null) {
                bilPoteg.current = true
                nastaviRazprto(odlocitev)
              }
            }}
            onPointerCancel={() => {
              zacetekPotega.current = null
            }}
            onClick={() => {
              if (bilPoteg.current) {
                bilPoteg.current = false
                return
              }
              nastaviRazprto((r) => !r)
            }}
            className="relative flex h-11 w-full touch-none select-none items-center justify-between gap-2 px-1 pt-1 text-left"
          >
            <span
              aria-hidden="true"
              className="absolute left-1/2 top-0 h-1 w-10 -translate-x-1/2 rounded-full bg-rob"
            />
            <span className="truncate text-[15px] font-bold">{ime}</span>
            {razprto ? (
              <ChevronDown size={20} className="shrink-0 text-sivo" aria-hidden="true" />
            ) : (
              <ChevronUp size={20} className="shrink-0 text-sivo" aria-hidden="true" />
            )}
          </button>
        )}

        {vsebina.vrsta === 'stojisce' && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['L', vsebina.levo, BARVA_LEVO],
                  ['D', vsebina.desno, BARVA_DESNO],
                ] as const
              ).map(([crka, s, barva]) => (
                <div key={crka} className="flex h-11 items-center gap-2 rounded-xl bg-ozadje px-2">
                  <span
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white"
                    style={{ background: s ? barva : '#b8b2a5' }}
                  >
                    {s?.stojisce.oznaka ?? '–'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">
                    {s ? oblikujRazdaljo(s.razdalja) : crka === 'L' ? 'Levo nihče' : 'Desno nihče'}
                  </span>
                  {s && (
                    <ArrowUp
                      size={20}
                      className="shrink-0"
                      style={{ transform: `rotate(${s.azimut}deg)` }}
                      aria-label={`smer ${stranNeba(s.azimut)}`}
                    />
                  )}
                </div>
              ))}
            </div>
            <VrsticaNavigacije
              cilj={vsebina.cilj}
              gps={gps}
              prihod={20}
              naCilju="Si na stojišču"
              doCilja="Do stojišča"
              barvaIkone="bg-pot"
            />
          </>
        )}

        {vsebina.vrsta === 'gonja' &&
          (vsebina.opisPoti ? (
            vsebina.naPoti ? (
              <Vrstica ikona={<Navigation size={15} />} barvaIkone="bg-gonjaci">
                <span className="text-[15px] font-extrabold text-gozd-700">Na svoji poti</span>
              </Vrstica>
            ) : (
              <VrsticaNavigacije
                cilj={vsebina.cilj}
                gps={gps}
                prihod={30}
                naCilju="Na začetku poti"
                doCilja="Do začetka poti"
                barvaIkone="bg-gonjaci"
              />
            )
          ) : (
            <p className="px-1 py-2 text-sm text-sivo">
              Vodja ti še ni vrisal poti. Hodi po navodilih vodje gonje.
            </p>
          ))}

        {vsebina.vrsta === 'nerazporejen' && (
          <>
            <p className="px-1 pt-1 text-sm text-sivo">
              {vsebina.objavljena
                ? 'Nisi razporejen na stojišče. Tapni stojišče za predogled sosedov.'
                : 'Razporeditev še ni objavljena. Tapni stojišče za predogled.'}
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {vsebina.linija.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => vsebina.izberi(s.id)}
                  className="h-11 rounded-[10px] border-2 border-rob bg-white text-[17px] font-extrabold"
                >
                  {s.oznaka}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {razprto && imaPodrobnosti && (
        <dl className="mt-2 space-y-1.5 border-t border-rob/60 px-1 pt-2.5 text-sm">
          {vsebina.vrsta === 'stojisce' && (
            <>
              {(
                [
                  ['Levo', vsebina.levo],
                  ['Desno', vsebina.desno],
                ] as const
              ).map(([naziv, s]) => (
                <Podrobnost key={naziv} naziv={s ? `${naziv} ${s.stojisce.oznaka}` : naziv}>
                  {s
                    ? `${vsebina.imeNa(s.stojisce.id) ?? 'prosto'} · ${oblikujRazdaljo(s.razdalja)} ${stranNeba(s.azimut)}`
                    : 'konec linije'}
                </Podrobnost>
              ))}
              {vsebina.nastavljac && <Podrobnost naziv="Nastavljač">{vsebina.nastavljac}</Podrobnost>}
            </>
          )}
          {vsebina.vrsta === 'gonja' && vsebina.opisPoti && (
            <>
              <Podrobnost naziv="Tvoja pot">{vsebina.opisPoti}</Podrobnost>
              {vsebina.odPoti !== null && (
                <Podrobnost naziv="Odmik od poti">{oblikujRazdaljo(vsebina.odPoti)}</Podrobnost>
              )}
              <Podrobnost naziv="Oznake">Z je začetek, K konec poti</Podrobnost>
            </>
          )}
          {!(vsebina.vrsta === 'gonja' && (vsebina.naPoti || !vsebina.opisPoti)) &&
            vsebina.cilj.razdalja !== null &&
            vsebina.cilj.smer !== null &&
            vsebina.cilj.razdalja > 20 && (
              <Podrobnost naziv="Hoja">
                ~{minuteHoje(vsebina.cilj.razdalja)} min proti {stranNeba(vsebina.cilj.smer)}
              </Podrobnost>
            )}
        </dl>
      )}
    </div>
  )
}

function Vrstica({
  ikona,
  barvaIkone,
  children,
}: {
  ikona: ReactNode
  barvaIkone: string
  children: ReactNode
}) {
  return (
    <div className="flex h-11 items-center gap-2 rounded-xl bg-ozadje px-2">
      <span className={clsx('grid h-7 w-7 shrink-0 place-items-center rounded-full text-white', barvaIkone)}>
        {ikona}
      </span>
      {children}
    </div>
  )
}

function VrsticaNavigacije({
  cilj,
  gps,
  prihod,
  naCilju,
  doCilja,
  barvaIkone,
}: {
  cilj: CiljNavigacije
  gps: StanjeGps
  prihod: number
  naCilju: string
  doCilja: string
  barvaIkone: string
}) {
  const stanje = stanjeNavigacije(cilj.razdalja, gps.polozaj?.natancnost ?? null, prihod)
  return (
    <Vrstica ikona={<Navigation size={15} />} barvaIkone={barvaIkone}>
      {stanje.vrsta === 'brez' ? (
        <span className="min-w-0 flex-1 truncate text-sm text-sivo">
          {gps.napaka ?? (gps.podprto ? 'Čakam na GPS …' : 'GPS ni na voljo.')}
        </span>
      ) : stanje.vrsta === 'prispel' ? (
        <span className="text-[15px] font-extrabold text-gozd-700">{naCilju}</span>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">
            {doCilja} {oblikujRazdaljo(stanje.razdalja)}
            {stanje.slabGps !== null && (
              <span className="ml-1.5 text-[13px] font-semibold text-jaz">GPS ±{stanje.slabGps} m</span>
            )}
          </span>
          {cilj.smer !== null && (
            <ArrowUp
              size={20}
              className="shrink-0"
              style={{ transform: `rotate(${cilj.smer}deg)` }}
              aria-label={`smer ${stranNeba(cilj.smer)}`}
            />
          )}
        </>
      )}
    </Vrstica>
  )
}

function Podrobnost({ naziv, children }: { naziv: string; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 font-semibold text-sivo">{naziv}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  )
}
