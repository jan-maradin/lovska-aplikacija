import { clsx } from 'clsx'
import { FileUp, Map as IkonaKarte, MapPin, Move, PenLine, Plus, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { Risanje } from '@/karta/Risanje'
import { RisbeNaKarti } from '@/karta/Risbe'
import { BARVE_3D, type Sloji3D } from '@/karta/sloji3d'
import { KlikNaKarto, latLngTocke, SlojObmocja, SlojTock, type OznakaTocke } from '@/karta/sloji'
import { dvojina, TIP_TOCKE } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import {
  povrsinaHa,
  tockaEwkt,
  vEwkt,
  vLatLng,
  type Geometrija,
  type LatLng,
  type VecPoligonov,
} from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { NapakaUvoza, preberiObmocje } from '@/lib/uvoz'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import {
  useLovisca,
  useNovoLovisce,
  useShraniTocko,
  useTocke,
  useUrediLovisce,
  type StalnaTocka,
} from '@/podatki/lovisce'
import { GlavaStrani } from '@/ui/Glava'
import { Gumb } from '@/ui/Gumb'
import { Kartica, Opozorilo, PraznoStanje, Skelet } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { StranSKarto } from '@/ui/PloscaKarte'
import { Vnos } from '@/ui/Polja'
import { NalaganjeStrani } from '@/ui/Vrtavka'
import { oznakaTocke, TockaObrazec } from './TockaObrazec'

type Nacin = 'pregled' | 'nova-tocka' | 'meja' | 'premik'

export default function Lovisce() {
  const { ld, jeVodstvo } = useAktivnaLd()
  const lovisca = useLovisca(ld?.id)
  if (!ld) return null
  if (lovisca.isLoading) return <NalaganjeStrani />
  if (lovisca.error) return <Opozorilo>{sporociloNapake(lovisca.error)}</Opozorilo>
  const lovisce = lovisca.data?.[0]
  if (!lovisce) return <BrezLovisca ld={ld.id} lahkoUstvari={jeVodstvo} />
  return <PregledLovisca ld={ld.id} lovisce={lovisce} lahkoUreja={jeVodstvo} />
}

function BrezLovisca({ ld, lahkoUstvari }: { ld: string; lahkoUstvari: boolean }) {
  const [ime, nastaviIme] = useState('')
  const novo = useNovoLovisce(ld)
  return (
    <>
      <GlavaStrani naslov="Lovišče" />
      <Kartica>
        <PraznoStanje
          ikona={<IkonaKarte size={26} />}
          naslov="Lovišče še ni pripravljeno"
          opis={
            lahkoUstvari
              ? 'Najprej poimenuj lovišče, nato nariši ali uvozi mejo in dodaj stojišča, preže in zbirališča.'
              : 'Gospodar ali skrbnik bo pripravil karto lovišča s stojišči.'
          }
          dejanje={
            lahkoUstvari && (
              <form
                className="flex w-full max-w-sm flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (ime.trim()) novo.mutate(ime.trim())
                }}
              >
                <Vnos
                  oznaka="Ime lovišča"
                  value={ime}
                  onChange={(e) => nastaviIme(e.target.value)}
                  className="flex-1 text-left"
                />
                <Gumb type="submit" nalaga={novo.isPending} disabled={!ime.trim()}>
                  Ustvari
                </Gumb>
              </form>
            )
          }
        />
        {novo.error && <Opozorilo className="m-4">{sporociloNapake(novo.error)}</Opozorilo>}
      </Kartica>
    </>
  )
}

const VRSTNI_RED: Enums<'tip_tocke'>[] = [
  'stojisce',
  'preza',
  'zbiralisce',
  'parkirisce',
  'krmisce',
  'mejnik',
  'drugo',
]

function PregledLovisca({
  ld,
  lovisce,
  lahkoUreja,
}: {
  ld: string
  lovisce: { id: string; ime: string; meja: VecPoligonov | null }
  lahkoUreja: boolean
}) {
  const tocke = useTocke(lovisce.id)
  const uredi = useUrediLovisce(ld)
  const shraniTocko = useShraniTocko(lovisce.id)
  const obvestila = useObvestila()
  const [nacin, nastaviNacin] = useState<Nacin>('pregled')
  const [izbrana, nastaviIzbrano] = useState<StalnaTocka | null>(null)
  const [nova, nastaviNovo] = useState<LatLng | null>(null)
  const [osnutekMeje, nastaviOsnutekMeje] = useState<Geometrija | null>(null)
  const [filter, nastaviFilter] = useState<Enums<'tip_tocke'> | 'vse'>('vse')
  const map = useRef<L.Map | null>(null)
  const uvoz = useRef<HTMLInputElement>(null)

  const ha = useMemo(
    () =>
      lovisce.meja
        ? lovisce.meja.coordinates.reduce((s, p) => s + povrsinaHa((p[0] ?? []).map(vLatLng)), 0)
        : 0,
    [lovisce.meja],
  )
  const oznake = useMemo<OznakaTocke[]>(
    () =>
      (tocke.data ?? []).map((t) => ({
        id: t.id,
        polozaj: latLngTocke(t.polozaj),
        besedilo: t.tip === 'stojisce' || t.tip === 'preza' ? oznakaTocke(t) : (t.ime ?? t.stevilka ?? ''),
        razred: `tip-${t.tip}`,
        naslov: `${TIP_TOCKE[t.tip]} ${oznakaTocke(t)}`,
      })),
    [tocke.data],
  )
  const sloji3d = useMemo<Sloji3D>(
    () => ({
      tocke: (tocke.data ?? []).map((t) => ({
        id: t.id,
        polozaj: latLngTocke(t.polozaj),
        besedilo: t.tip === 'stojisce' || t.tip === 'preza' ? oznakaTocke(t) : '',
        barva:
          t.tip === 'stojisce' || t.tip === 'preza'
            ? BARVE_3D.stojisce
            : t.tip === 'zbiralisce'
              ? BARVE_3D.zbor
              : '#5d6661',
        zastava: t.tip === 'zbiralisce',
      })),
      crte: [],
      obmocja: (lovisce.meja?.coordinates ?? []).map((p) => ({
        obroc: (p[0] ?? []).map(vLatLng),
        barva: BARVE_3D.meja,
      })),
    }),
    [tocke.data, lovisce.meja],
  )
  const skupine = useMemo(() => {
    const s = new Map<Enums<'tip_tocke'>, StalnaTocka[]>()
    for (const t of tocke.data ?? [])
      if (filter === 'vse' || filter === t.tip) s.set(t.tip, [...(s.get(t.tip) ?? []), t])
    return VRSTNI_RED.filter((t) => s.has(t)).map((t) => [t, s.get(t)!] as const)
  }, [tocke.data, filter])

  function shraniMejo(g: Geometrija | null) {
    if (!g) return
    const mp: VecPoligonov =
      g.type === 'MultiPolygon'
        ? g
        : g.type === 'Polygon'
          ? { type: 'MultiPolygon', coordinates: [g.coordinates] }
          : (null as never)
    uredi.mutate(
      { id: lovisce.id, meja: vEwkt(mp) },
      {
        onSuccess: () => {
          obvestila.uspeh('Meja lovišča je shranjena.')
          nastaviNacin('pregled')
          nastaviOsnutekMeje(null)
        },
        onError: (e) => obvestila.napaka(sporociloNapake(e)),
      },
    )
  }

  async function uvoziDatoteko(f: File | undefined) {
    if (!f) return
    try {
      shraniMejo(preberiObmocje(f.name, await f.text()))
    } catch (e) {
      obvestila.napaka(e instanceof NapakaUvoza ? e.message : 'Datoteke ni mogoče prebrati.')
    } finally {
      if (uvoz.current) uvoz.current.value = ''
    }
  }

  const steviloStojisc = (tocke.data ?? []).filter((t) => t.tip === 'stojisce').length

  return (
    <>
      <StranSKarto
        povzetek={
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate text-base font-extrabold">{lovisce.ime}</span>
            <span className="shrink-0 text-sm text-sivo">
              {steviloStojisc} {dvojina(steviloStojisc, 'stojišče', 'stojišči', 'stojišča', 'stojišč')}
            </span>
          </div>
        }
        glava={
          <div>
            <h1 className="text-xl font-extrabold tracking-tight lg:text-2xl">{lovisce.ime}</h1>
            <p className="mt-0.5 text-sm text-sivo">
              {ha ? `${Math.round(ha).toLocaleString('sl-SI')} ha · ` : 'Meja ni vrisana · '}
              {steviloStojisc} {dvojina(steviloStojisc, 'stojišče', 'stojišči', 'stojišča', 'stojišč')}
            </p>
            {lahkoUreja && nacin === 'pregled' && (
              <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 [&>*]:shrink-0">
                <Gumb velikost="sm" ikona={<Plus size={16} />} onClick={() => nastaviNacin('nova-tocka')}>
                  Točka
                </Gumb>
                <Gumb
                  velikost="sm"
                  vrsta="sekundarni"
                  ikona={<PenLine size={16} />}
                  onClick={() => nastaviNacin('meja')}
                >
                  {lovisce.meja ? 'Uredi mejo' : 'Nariši mejo'}
                </Gumb>
                <Gumb
                  velikost="sm"
                  vrsta="sekundarni"
                  ikona={<FileUp size={16} />}
                  onClick={() => uvoz.current?.click()}
                >
                  Uvozi
                </Gumb>
                <Gumb
                  velikost="sm"
                  vrsta="duh"
                  ikona={<Move size={16} />}
                  onClick={() => nastaviNacin('premik')}
                >
                  Premakni
                </Gumb>
                <input
                  ref={uvoz}
                  type="file"
                  accept=".geojson,.json,.kml,.gpx,application/vnd.google-earth.kml+xml,application/gpx+xml"
                  className="hidden"
                  onChange={(e) => uvoziDatoteko(e.target.files?.[0])}
                />
              </div>
            )}
          </div>
        }
        karta={
          <Karta
            className="h-full"
            ob={(m) => (map.current = m)}
            sloji3d={sloji3d}
            ob3d={(id) => nacin === 'pregled' && nastaviIzbrano(tocke.data?.find((t) => t.id === id) ?? null)}
          >
            {nacin !== 'meja' && (
              <SlojObmocja geometrija={lovisce.meja} barva="#ffffff" prilagodi debelina={3} />
            )}
            <SlojTock
              tocke={oznake}
              ob={(id) => nacin === 'pregled' && nastaviIzbrano(tocke.data?.find((t) => t.id === id) ?? null)}
              vlecljive={nacin === 'premik'}
              premik={(id, p) =>
                shraniTocko.mutate(
                  { id, polozaj: tockaEwkt(p[0], p[1]) },
                  {
                    onSuccess: () => obvestila.uspeh('Položaj je shranjen.'),
                    onError: (e) => obvestila.napaka(sporociloNapake(e)),
                  },
                )
              }
            />
            {nacin === 'pregled' && (
              <RisbeNaKarti
                cilj={{ lovisce_id: lovisce.id }}
                lahkoRise={lahkoUreja}
                jeVodstvo={lahkoUreja}
                orodjaZgoraj
              />
            )}
            {nacin === 'nova-tocka' && (
              <KlikNaKarto
                ob={(p) => {
                  nastaviNovo(p)
                  nastaviNacin('pregled')
                }}
              />
            )}
            {nacin === 'meja' && (
              <Risanje oblika="Polygon" zacetna={lovisce.meja} barva="#ff6b1a" ob={nastaviOsnutekMeje} />
            )}
            {nacin !== 'pregled' && (
              <NavodiloNacina
                nacin={nacin}
                nalaga={uredi.isPending}
                lahkoShrani={!!osnutekMeje}
                shrani={() => shraniMejo(osnutekMeje)}
                koncaj={() => {
                  nastaviNacin('pregled')
                  nastaviOsnutekMeje(null)
                }}
              />
            )}
          </Karta>
        }
        plosca={
          <div className="pb-6">
            <div className="flex gap-1.5 overflow-x-auto px-4 py-3 lg:px-5">
              {(['vse', ...VRSTNI_RED.filter((t) => tocke.data?.some((x) => x.tip === t))] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => nastaviFilter(t)}
                    className={clsx(
                      'h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold transition-colors',
                      filter === t ? 'bg-besedilo text-white' : 'bg-pesek-100 text-sivo hover:text-besedilo',
                    )}
                  >
                    {t === 'vse' ? 'Vse' : TIP_TOCKE[t]}
                  </button>
                ),
              )}
            </div>
            {tocke.isLoading ? (
              <div className="space-y-2 px-4 lg:px-5">
                <Skelet className="h-12" />
                <Skelet className="h-12" />
              </div>
            ) : !tocke.data?.length ? (
              <PraznoStanje
                ikona={<MapPin size={24} />}
                naslov="Ni točk"
                opis={
                  lahkoUreja ? 'Klikni »Točka« in nato mesto na karti.' : 'Gospodar še ni vrisal stojišč.'
                }
              />
            ) : (
              skupine.map(([tip, seznam]) => (
                <section key={tip} className="mb-2">
                  <h2 className="px-4 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-sivo lg:px-5">
                    {TIP_TOCKE[tip]} · {seznam.length}
                  </h2>
                  <ul>
                    {seznam.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => {
                            nastaviIzbrano(t)
                            map.current?.flyTo(latLngTocke(t.polozaj), Math.max(map.current.getZoom(), 17), {
                              duration: 0.5,
                            })
                          }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-pesek-50 lg:px-5"
                        >
                          <span
                            className={clsx(
                              'grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white',
                              tip === 'stojisce' || tip === 'preza' ? 'bg-besedilo' : 'bg-sivo',
                            )}
                          >
                            {tip === 'stojisce' || tip === 'preza' ? oznakaTocke(t) : TIP_TOCKE[tip][0]}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">
                              {t.ime || `${TIP_TOCKE[tip]} ${oznakaTocke(t)}`}
                            </span>
                            {t.opomba && (
                              <span className="block truncate text-[13px] text-sivo">{t.opomba}</span>
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        }
      />
      {(izbrana || nova) && (
        <TockaObrazec
          key={izbrana?.id ?? 'nova'}
          ld={ld}
          lovisce={lovisce.id}
          tocka={izbrana}
          polozaj={nova}
          lahkoUreja={lahkoUreja}
          zapri={() => {
            nastaviIzbrano(null)
            nastaviNovo(null)
          }}
        />
      )}
    </>
  )
}

function NavodiloNacina({
  nacin,
  shrani,
  koncaj,
  lahkoShrani,
  nalaga,
}: {
  nacin: Exclude<Nacin, 'pregled'>
  shrani: () => void
  koncaj: () => void
  lahkoShrani: boolean
  nalaga: boolean
}) {
  const besedilo = {
    'nova-tocka': 'Klikni na karto, kjer je nova točka.',
    meja: 'Klikaj oglišča meje, zaključi s klikom na prvo. Oglišča lahko premikaš.',
    premik: 'Povleci točko na novo mesto. Položaj se shrani takoj.',
  }[nacin]
  return (
    <div className="absolute inset-x-3 top-3 z-[1000] mx-auto flex max-w-lg animate-vstop items-center gap-3 rounded-2xl bg-besedilo px-4 py-3 text-sm text-white shadow-senca sm:right-auto">
      <span className="flex-1 font-medium">{besedilo}</span>
      {nacin === 'meja' && (
        <Gumb velikost="sm" vrsta="zeleni" disabled={!lahkoShrani} nalaga={nalaga} onClick={shrani}>
          Shrani
        </Gumb>
      )}
      <button
        type="button"
        onClick={koncaj}
        aria-label="Končaj"
        className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"
      >
        <X size={18} />
      </button>
    </div>
  )
}
