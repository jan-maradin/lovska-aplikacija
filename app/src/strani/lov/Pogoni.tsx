import { clsx } from 'clsx'
import {
  ArrowDown,
  ArrowUp,
  Eraser,
  Footprints,
  MoveRight,
  Pentagon,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { SlojPogona } from '@/karta/pogon'
import { Risanje } from '@/karta/Risanje'
import {
  KlikNaKarto,
  latLngTocke,
  PrilagodiPogled,
  SlojObmocja,
  SlojTock,
  type OznakaTocke,
} from '@/karta/sloji'
import { dvojina } from '@/lib/besedila'
import { tockaEwkt, vEwkt, type Geometrija, type LatLng } from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { useNastaviStojisca, useOdstraniPogon, useShraniPogon, type Pogon } from '@/podatki/lov'
import { useLovisca, useTocke } from '@/podatki/lovisce'
import { Gumb } from '@/ui/Gumb'
import { Kartica, PraznoStanje } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'
import { Vnos } from '@/ui/Polja'
import { useLovKontekst } from './Lov'

type Nacin = 'pregled' | 'obmocje' | 'stojisca' | 'smer' | 'pot'
type Izbrano = { stalna_tocka_id: string | null; oznaka: string; polozaj: LatLng }

export default function Pogoni() {
  const { lov, pogoni, jeVodstvoLova, zaklenjen } = useLovKontekst()
  const lovisca = useLovisca(lov.ld_id)
  const meja = lovisca.data?.find((l) => l.id === lov.lovisce_id)?.meja ?? null
  const tocke = useTocke(lov.lovisce_id)
  const shrani = useShraniPogon(lov.id)
  const odstrani = useOdstraniPogon(lov.id)
  const nastaviStojisca = useNastaviStojisca(lov.id)
  const obvestila = useObvestila()
  const [izbranId, nastaviIzbranId] = useState<string | null>(pogoni[0]?.id ?? null)
  const [nacin, nastaviNacin] = useState<Nacin>('pregled')
  const [osnutek, nastaviOsnutek] = useState<Geometrija | null>(null)
  const [izbor, nastaviIzbor] = useState<Izbrano[]>([])
  const [brisem, nastaviBrisem] = useState(false)
  // »Nariši znova«: obstoječa risba se skrije in začne se novo risanje
  const [znova, nastaviZnova] = useState(false)
  const lahkoUreja = jeVodstvoLova && !zaklenjen
  const pogon = pogoni.find((p) => p.id === izbranId) ?? pogoni[0] ?? null

  const stalnaStojisca = useMemo(
    () => (tocke.data ?? []).filter((t) => t.tip === 'stojisce' || t.tip === 'preza'),
    [tocke.data],
  )

  const oznake = useMemo<OznakaTocke[]>(() => {
    if (nacin === 'stojisca') {
      const poId = new Map(izbor.map((s, i) => [s.stalna_tocka_id, i]))
      return [
        ...stalnaStojisca.map((t) => ({
          id: t.id,
          polozaj: latLngTocke(t.polozaj),
          besedilo: t.stevilka ?? t.ime ?? '•',
          razred: poId.has(t.id) ? 'izbrano' : 'prazno',
        })),
        ...izbor
          .filter((s) => !s.stalna_tocka_id)
          .map((s, i) => ({ id: `zacasno-${i}`, polozaj: s.polozaj, besedilo: s.oznaka, razred: 'izbrano' })),
      ]
    }
    const vPogonu = new Set(pogon?.stojisca.map((s) => s.stalna_tocka_id))
    return [
      ...stalnaStojisca
        .filter((t) => !vPogonu.has(t.id))
        .map((t) => ({
          id: t.id,
          polozaj: latLngTocke(t.polozaj),
          besedilo: t.stevilka ?? '•',
          razred: 'prazno',
        })),
      ...(pogon?.stojisca ?? []).map((s) => ({
        id: s.id,
        polozaj: latLngTocke(s.polozaj),
        besedilo: s.oznaka,
      })),
    ]
  }, [nacin, izbor, stalnaStojisca, pogon])

  function zacni(n: Nacin) {
    if (n === 'stojisca' && pogon)
      nastaviIzbor(
        pogon.stojisca.map((s) => ({
          stalna_tocka_id: s.stalna_tocka_id,
          oznaka: s.oznaka,
          polozaj: latLngTocke(s.polozaj),
        })),
      )
    nastaviOsnutek(null)
    nastaviZnova(false)
    nastaviNacin(n)
  }

  /** Obstoječa geometrija za trenutni način risanja (stabilna referenca, da Risanje ne utripa). */
  const obstojeca = useMemo<Geometrija | null>(() => {
    if (!pogon) return null
    if (nacin === 'obmocje') return pogon.obmocje
    if (nacin === 'smer') return pogon.smer_gonje
    if (nacin === 'pot')
      return pogon.pot_gonjacev?.coordinates[0]
        ? { type: 'LineString', coordinates: pogon.pot_gonjacev.coordinates[0] }
        : null
    return null
  }, [pogon, nacin])

  function narisiZnova() {
    nastaviOsnutek(null)
    nastaviZnova(true)
  }

  function izbrisiRisbo() {
    if (!pogon) return
    const polje = { obmocje: 'obmocje', smer: 'smer_gonje', pot: 'pot_gonjacev' } as const
    if (nacin !== 'obmocje' && nacin !== 'smer' && nacin !== 'pot') return
    shrani.mutate(
      { id: pogon.id, [polje[nacin]]: null },
      {
        onSuccess: () => (obvestila.uspeh('Risba je izbrisana.'), nastaviNacin('pregled')),
        onError: (e: unknown) => obvestila.napaka(sporociloNapake(e)),
      },
    )
  }

  async function novPogon() {
    const zap = Math.max(0, ...pogoni.map((p) => p.zap_st)) + 1
    shrani.mutate(
      { zap_st: zap, ime: `Pogon ${zap}` },
      { onSuccess: (id) => nastaviIzbranId(id), onError: (e) => obvestila.napaka(sporociloNapake(e)) },
    )
  }

  function shraniNacin() {
    if (!pogon) return
    const koncaj = {
      onSuccess: () => (obvestila.uspeh('Shranjeno.'), nastaviNacin('pregled')),
      onError: (e: unknown) => obvestila.napaka(sporociloNapake(e)),
    }
    if (nacin === 'stojisca')
      return nastaviStojisca.mutate(
        {
          pogon: pogon.id,
          obstojeca: pogon.stojisca,
          izbrana: izbor.map((s) => ({
            stalna_tocka_id: s.stalna_tocka_id,
            oznaka: s.oznaka,
            polozaj: tockaEwkt(s.polozaj[0], s.polozaj[1]),
          })),
        },
        koncaj,
      )
    if (!osnutek) return
    if (nacin === 'obmocje' && osnutek.type === 'Polygon')
      shrani.mutate({ id: pogon.id, obmocje: vEwkt(osnutek) }, koncaj)
    if (nacin === 'smer' && osnutek.type === 'LineString')
      shrani.mutate({ id: pogon.id, smer_gonje: vEwkt(osnutek) }, koncaj)
    if (nacin === 'pot' && osnutek.type === 'LineString')
      shrani.mutate(
        {
          id: pogon.id,
          pot_gonjacev: vEwkt({ type: 'MultiLineString', coordinates: [osnutek.coordinates] }),
        },
        koncaj,
      )
  }

  function preklopiStojisce(id: string) {
    const t = stalnaStojisca.find((x) => x.id === id)
    if (!t) return
    nastaviIzbor((s) =>
      s.some((x) => x.stalna_tocka_id === id)
        ? s.filter((x) => x.stalna_tocka_id !== id)
        : [
            ...s,
            {
              stalna_tocka_id: id,
              oznaka: t.stevilka ?? t.ime ?? String(s.length + 1),
              polozaj: latLngTocke(t.polozaj),
            },
          ],
    )
  }

  const premakni = (i: number, d: -1 | 1) =>
    nastaviIzbor((s) => {
      const n = [...s]
      const j = i + d
      if (j < 0 || j >= n.length) return s
      ;[n[i], n[j]] = [n[j]!, n[i]!]
      return n
    })

  if (!pogoni.length)
    return (
      <Kartica>
        <PraznoStanje
          ikona={<Target size={26} />}
          naslov="Lov še nima pogonov"
          opis="Vsak pogon ima svoje območje, stojišča in pot gonjačev. Udeleženci so na ravni lova, razporeditev na ravni pogona."
          dejanje={
            lahkoUreja && (
              <Gumb ikona={<Plus size={18} />} nalaga={shrani.isPending} onClick={novPogon}>
                Dodaj pogon
              </Gumb>
            )
          }
        />
      </Kartica>
    )

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
      <div className="space-y-3">
        {pogoni.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              nastaviIzbranId(p.id)
              nastaviNacin('pregled')
            }}
            className={clsx(
              'flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors',
              p.id === pogon?.id
                ? 'border-besedilo bg-white shadow-kartica'
                : 'border-rob/70 bg-white/60 hover:bg-white',
            )}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gonjaci text-lg font-extrabold text-white">
              {p.zap_st}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{p.ime || `Pogon ${p.zap_st}`}</span>
              <span className="block text-[13px] text-sivo">
                {p.stojisca.length}{' '}
                {dvojina(p.stojisca.length, 'stojišče', 'stojišči', 'stojišča', 'stojišč')}
                {!p.obmocje && ' · brez območja'}
              </span>
            </span>
          </button>
        ))}
        {lahkoUreja && (
          <Gumb
            vrsta="sekundarni"
            polna
            ikona={<Plus size={18} />}
            nalaga={shrani.isPending}
            onClick={novPogon}
          >
            Dodaj pogon
          </Gumb>
        )}
      </div>

      {pogon && (
        <div className="space-y-4">
          {lahkoUreja && (
            <Kartica className="p-3 sm:p-4">
              <div className="flex flex-wrap items-end gap-3">
                <Vnos
                  key={pogon.id}
                  oznaka="Ime pogona"
                  defaultValue={pogon.ime ?? ''}
                  className="min-w-[180px] flex-1"
                  onBlur={(e) =>
                    e.target.value.trim() !== (pogon.ime ?? '') &&
                    shrani.mutate({ id: pogon.id, ime: e.target.value.trim() || null })
                  }
                />
                <Gumb
                  vrsta="nevarni"
                  velikost="md"
                  ikona={<Trash2 size={17} />}
                  onClick={() => nastaviBrisem(true)}
                >
                  Odstrani
                </Gumb>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ['stojisca', 'Stojišča', <Target key="s" size={17} />],
                    ['obmocje', 'Območje', <Pentagon key="o" size={17} />],
                    ['smer', 'Smer gonje', <MoveRight key="m" size={17} />],
                    ['pot', 'Pot gonjačev', <Footprints key="p" size={17} />],
                  ] as const
                ).map(([n, oznaka, ikona]) => (
                  <Gumb
                    key={n}
                    vrsta={nacin === n ? 'primarni' : 'sekundarni'}
                    velikost="sm"
                    ikona={ikona}
                    onClick={() => zacni(n)}
                  >
                    {oznaka}
                  </Gumb>
                ))}
              </div>
            </Kartica>
          )}

          <div className="relative overflow-hidden rounded-2xl border border-rob/70 shadow-kartica">
            <Karta className="h-[62dvh] min-h-[420px]">
              <SlojObmocja geometrija={meja} prilagodi={!pogon.obmocje} />
              {nacin !== 'obmocje' && (
                <SlojPogona
                  obmocje={pogon.obmocje}
                  potGonjacev={nacin === 'pot' ? null : pogon.pot_gonjacev}
                  smerGonje={nacin === 'smer' ? null : pogon.smer_gonje}
                  napis={pogon.ime || `Pogon ${pogon.zap_st}`}
                />
              )}
              {pogon.obmocje && <PrilagodiPogled geometrija={pogon.obmocje} />}
              <SlojTock tocke={oznake} ob={(id) => nacin === 'stojisca' && preklopiStojisce(id)} />
              {(nacin === 'obmocje' || nacin === 'smer' || nacin === 'pot') && (
                <Risanje
                  key={`${nacin}-${znova ? 'znova' : 'uredi'}`}
                  oblika={nacin === 'obmocje' ? 'Polygon' : 'Line'}
                  zacetna={znova ? null : obstojeca}
                  ob={nastaviOsnutek}
                />
              )}
              {nacin === 'stojisca' && (
                <KlikNaKarto
                  kazalec={false}
                  ob={(p) => {
                    const oznaka = window.prompt('Oznaka začasnega stojišča (npr. 7a):')
                    if (oznaka?.trim())
                      nastaviIzbor((s) => [
                        ...s,
                        { stalna_tocka_id: null, oznaka: oznaka.trim().slice(0, 20), polozaj: p },
                      ])
                  }}
                />
              )}
              {nacin !== 'pregled' && (
                <div className="absolute left-3 right-[104px] top-3 z-[1000] flex max-w-xl animate-vstop items-center gap-3 rounded-2xl bg-besedilo px-4 py-3 text-sm text-white shadow-senca">
                  <span className="flex-1 font-medium">
                    {nacin !== 'stojisca' && obstojeca && !znova
                      ? 'Premikaj oglišča, da popraviš risbo, ali jo nariši znova.'
                      : {
                          stojisca:
                            'Klikaj stojišča po vrsti od levega do desnega krila. Klik drugam doda začasno stojišče.',
                          obmocje: 'Obkroži območje pogona; zaključi s klikom na prvo točko.',
                          smer: 'Nariši puščico smeri gonje: začetek in konec, zaključi z dvojnim klikom.',
                          pot: 'Nariši pot gonjačev od začetka do konca, zaključi z dvojnim klikom.',
                        }[nacin]}
                  </span>
                  {nacin !== 'stojisca' && obstojeca && !znova && (
                    <>
                      <button
                        type="button"
                        onClick={narisiZnova}
                        className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-semibold hover:bg-white/10"
                        title="Skrij obstoječo risbo in nariši novo"
                      >
                        <RotateCcw size={15} />
                        <span className="hidden sm:inline">Nariši znova</span>
                      </button>
                      <button
                        type="button"
                        onClick={izbrisiRisbo}
                        disabled={shrani.isPending}
                        className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-red-200 hover:bg-white/10"
                        title="Izbriši risbo"
                      >
                        <Eraser size={15} />
                        <span className="hidden sm:inline">Izbriši</span>
                      </button>
                    </>
                  )}
                  <Gumb
                    velikost="sm"
                    vrsta="zeleni"
                    disabled={nacin !== 'stojisca' && !osnutek}
                    nalaga={shrani.isPending || nastaviStojisca.isPending}
                    onClick={shraniNacin}
                  >
                    Shrani
                  </Gumb>
                  <button
                    type="button"
                    onClick={() => nastaviNacin('pregled')}
                    aria-label="Prekliči"
                    className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>
              )}
            </Karta>
          </div>

          {nacin === 'stojisca' && (
            <Kartica>
              <div className="border-b border-rob/60 px-4 py-3 text-sm font-bold">
                Linija stojišč · {izbor.length}
              </div>
              {izbor.length ? (
                <ol className="divide-y divide-rob/60">
                  {izbor.map((s, i) => (
                    <li
                      key={`${s.stalna_tocka_id ?? s.oznaka}-${i}`}
                      className="flex items-center gap-3 px-4 py-2"
                    >
                      <span className="w-6 text-right text-[13px] tabular-nums text-sivo">{i + 1}.</span>
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-gozd-600 text-[13px] font-bold text-white">
                        {s.oznaka}
                      </span>
                      <span className="flex-1 text-sm">
                        {s.stalna_tocka_id ? 'Stalno stojišče' : 'Začasno stojišče'}
                      </span>
                      <button
                        type="button"
                        aria-label="Gor"
                        onClick={() => premakni(i, -1)}
                        className="grid h-9 w-9 place-items-center rounded-lg hover:bg-pesek-100"
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Dol"
                        onClick={() => premakni(i, 1)}
                        className="grid h-9 w-9 place-items-center rounded-lg hover:bg-pesek-100"
                      >
                        <ArrowDown size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Odstrani"
                        onClick={() => nastaviIzbor((x) => x.filter((_, j) => j !== i))}
                        className="grid h-9 w-9 place-items-center rounded-lg text-sivo hover:bg-pesek-100 hover:text-jaz"
                      >
                        <X size={16} />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="px-4 py-4 text-sm text-sivo">Klikni stojišča na karti.</p>
              )}
            </Kartica>
          )}
        </div>
      )}
      <Potrditev
        odprt={brisem}
        zapri={() => nastaviBrisem(false)}
        naslov={`Odstranim ${pogon?.ime ?? 'pogon'}?`}
        opis="Odstranijo se tudi stojišča in razporeditev tega pogona."
        oznakaPotrditve="Odstrani"
        nalaga={odstrani.isPending}
        potrdi={() =>
          pogon &&
          odstrani.mutate(pogon.id, {
            onSuccess: () => {
              nastaviBrisem(false)
              nastaviIzbranId(null)
            },
            onError: (e) => obvestila.napaka(sporociloNapake(e)),
          })
        }
      />
    </div>
  )
}

export type { Pogon }
