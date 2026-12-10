import { clsx } from 'clsx'
import { ArrowLeft, ArrowUp, CloudOff, Download, Navigation, TriangleAlert, Wifi } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSeja } from '@/auth/Seja'
import { Karta } from '@/karta/Karta'
import { SlojPogona } from '@/karta/pogon'
import { BARVE_3D, type Sloji3D } from '@/karta/sloji3d'
import { opisPoti, SlojPotiGonjacev, type PotGonjaca } from '@/karta/potiGonjacev'
import { SlojObmocja } from '@/karta/sloji'
import { oblikujCas } from '@/lib/besedila'
import {
  azimut,
  minuteHoje,
  oblikujRazdaljo,
  razdalja,
  razdaljaDoCrte,
  smerProtiPogonu,
  sosedje,
  stranNeba,
  vLatLng,
  type LatLng,
} from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { shranjenUporabnik } from '@/lib/supabase'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo } from '@/ui/Kartica'
import { NalaganjeStrani } from '@/ui/Vrtavka'
import { SlojPolozaja, SlojStojiscTerena, SlojZbora, type StojisceTerena } from './SlojiTerena'
import { odmikOdStojisca, useGps, type StanjeOdmika } from './useGps'
import { usePaket } from './usePaket'

function useNaSpletu() {
  const [naSpletu, nastavi] = useState(navigator.onLine)
  useEffect(() => {
    const da = () => nastavi(true)
    const ne = () => nastavi(false)
    window.addEventListener('online', da)
    window.addEventListener('offline', ne)
    return () => {
      window.removeEventListener('online', da)
      window.removeEventListener('offline', ne)
    }
  }, [])
  return naSpletu
}

/** Dan lova na terenu: karta pogona, moje stojišče, soseda, pot do stojišča in opozorilo ob odmiku. Deluje brez signala. */
export default function Teren() {
  const { id = '' } = useParams()
  const { uporabnik } = useSeja()
  const { shranjen, prenos, prenesi } = usePaket(id)
  const naSpletu = useNaSpletu()
  const gps = useGps()
  const [izbranPogon, nastaviIzbranPogon] = useState<string | null>(null)
  const [predogled, nastaviPredogled] = useState<string | null>(null)
  const [odmik, nastaviOdmik] = useState<StanjeOdmika>({ naStojiscu: false, odmik: null, opozorilo: false })
  const [odmikPoti, nastaviOdmikPoti] = useState<StanjeOdmika>({
    naStojiscu: false,
    odmik: null,
    opozorilo: false,
  })

  const paket = shranjen?.paket
  // brez signala in s poteklim žetonom seje ni, shranjen uporabnik pa je (glej shranjenUporabnik)
  const mojId = uporabnik?.id ?? shranjenUporabnik()
  const jaz = paket?.udelezenci.find((u) => u.profil_id === mojId) ?? null
  const pogon =
    paket?.pogoni.find((p) => p.id === izbranPogon) ??
    paket?.pogoni.find((p) => p.razporeditev_objavljena) ??
    paket?.pogoni[0] ??
    null
  const imena = useMemo(() => new Map(paket?.udelezenci.map((u) => [u.id, u.ime])), [paket])

  const linija = useMemo(
    () =>
      (pogon?.stojisca ?? [])
        .slice()
        .sort((a, b) => a.zaporedje - b.zaporedje)
        .map((s) => ({ id: s.id, oznaka: s.oznaka, polozaj: vLatLng(s.polozaj.coordinates) })),
    [pogon],
  )
  const mojeId =
    pogon?.razporeditev.find((r) => r.udelezba_id === jaz?.id && r.stojisce_pogona_id)?.stojisce_pogona_id ??
    null
  const fokus = mojeId ?? predogled
  const { levo, desno } = fokus ? sosedje(linija, fokus) : { levo: null, desno: null }
  const naStojiscu = useMemo(
    () =>
      new Map(
        pogon?.razporeditev
          .filter((r) => r.stojisce_pogona_id)
          .map((r) => [r.stojisce_pogona_id!, r.udelezba_id]),
      ),
    [pogon],
  )
  const drugaVloga = pogon?.razporeditev.find((r) => r.udelezba_id === jaz?.id && !r.stojisce_pogona_id)
  // vsak gonjač in vodnik psa ima svojo pot; moja je poudarjena
  const poti = useMemo<PotGonjaca[]>(
    () =>
      (pogon?.razporeditev ?? [])
        .filter((r) => r.pot?.type === 'LineString' && r.pot.coordinates.length > 1)
        .map((r) => ({
          id: r.id,
          ime: imena.get(r.udelezba_id) ?? '',
          pot: r.pot!,
          vodnikPsa: r.vloga === 'vodnik_psa',
          jaz: r.udelezba_id === jaz?.id,
        })),
    [pogon, imena, jaz?.id],
  )
  const mojaPot = drugaVloga?.pot?.type === 'LineString' ? drugaVloga.pot : null
  const mojaPotLL = useMemo(() => mojaPot?.coordinates.map(vLatLng) ?? [], [mojaPot])
  const zacetekPoti = mojaPotLL[0] ?? null
  const doZacetka = gps.polozaj && zacetekPoti ? razdalja(gps.polozaj.tocka, zacetekPoti) : null
  const odPoti = gps.polozaj && mojaPotLL.length > 1 ? razdaljaDoCrte(gps.polozaj.tocka, mojaPotLL) : null

  // smer pogleda stojišč: proti potem gonje (posamezne ali skupna) ali sredini območja
  const tockeGonje = useMemo(
    () => [
      ...(pogon?.razporeditev.flatMap((r) => r.pot?.coordinates.map(vLatLng) ?? []) ?? []),
      ...(pogon?.pot_gonjacev?.coordinates.flat().map(vLatLng) ?? []),
    ],
    [pogon],
  )
  const obmocjeLL = useMemo(() => pogon?.obmocje?.coordinates[0]?.map(vLatLng) ?? [], [pogon])
  const stojisca = useMemo<StojisceTerena[]>(
    () =>
      linija.map((s) => ({
        ...s,
        razred:
          s.id === fokus
            ? 'jaz'
            : s.id === levo?.stojisce.id
              ? 'levo'
              : s.id === desno?.stojisce.id
                ? 'desno'
                : '',
        ime: imena.get(naStojiscu.get(s.id) ?? ''),
        smer: smerProtiPogonu(s.polozaj, tockeGonje, obmocjeLL),
      })),
    [linija, fokus, levo, desno, imena, naStojiscu, tockeGonje, obmocjeLL],
  )
  const zborLL = useMemo(
    () => (paket?.lov.zbor_kraj ? vLatLng(paket.lov.zbor_kraj.coordinates) : null),
    [paket],
  )
  const sloji3d = useMemo<Sloji3D>(
    () => ({
      tocke: [
        ...stojisca.map((s) => ({
          id: s.id,
          polozaj: s.polozaj,
          besedilo: s.oznaka,
          barva: s.razred ? BARVE_3D[s.razred] : BARVE_3D.stojisce,
          poudarjeno: s.razred === 'jaz',
        })),
        ...(zborLL
          ? [{ id: 'zbor', polozaj: zborLL, besedilo: '', barva: BARVE_3D.zbor, zastava: true }]
          : []),
      ],
      crte: [
        ...stojisca
          .filter((s) => s.razred === 'levo' || s.razred === 'desno')
          .flatMap((s) => {
            const jaz = stojisca.find((x) => x.razred === 'jaz')
            return jaz
              ? [
                  {
                    tocke: [jaz.polozaj, s.polozaj],
                    barva: BARVE_3D[s.razred as 'levo' | 'desno'],
                    debelina: 0.8,
                  },
                ]
              : []
          }),
        ...poti.map((p) => ({
          tocke: p.pot.coordinates.map(vLatLng),
          barva: p.vodnikPsa ? BARVE_3D.vodnikPsa : BARVE_3D.gonja,
          debelina: p.jaz ? 2 : 1.2,
        })),
        ...(poti.length
          ? []
          : (pogon?.pot_gonjacev?.coordinates ?? []).map((c) => ({
              tocke: c.map(vLatLng),
              barva: BARVE_3D.gonja,
            }))),
      ],
      obmocja: obmocjeLL.length ? [{ obroc: obmocjeLL, barva: BARVE_3D.gonja }] : [],
      fokus: mojaPotLL.length
        ? [...mojaPotLL, ...stojisca.filter((s) => s.razred).map((s) => s.polozaj)]
        : stojisca.some((s) => s.razred)
          ? stojisca.filter((s) => s.razred).map((s) => s.polozaj)
          : stojisca.map((s) => s.polozaj),
    }),
    [stojisca, zborLL, poti, pogon, obmocjeLL, mojaPotLL],
  )
  const ciljTocka: LatLng | null = linija.find((s) => s.id === fokus)?.polozaj ?? null
  const doCilja = gps.polozaj && ciljTocka ? razdalja(gps.polozaj.tocka, ciljTocka) : null

  useEffect(() => {
    if (!mojeId) return
    nastaviOdmik((prej) => {
      const novo = odmikOdStojisca(prej, doCilja)
      if (novo.opozorilo && !prej.opozorilo && 'vibrate' in navigator) navigator.vibrate([400, 150, 400])
      return novo
    })
  }, [doCilja, mojeId])

  // gonjač: ko je enkrat na svoji poti (< 30 m), opozori ob odmiku > 60 m
  useEffect(() => {
    if (!mojaPot) return
    nastaviOdmikPoti((prej) => {
      const novo = odmikOdStojisca(prej, odPoti, { prihod: 30, odmik: 60 })
      if (novo.opozorilo && !prej.opozorilo && 'vibrate' in navigator) navigator.vibrate([400, 150, 400])
      return novo
    })
  }, [odPoti, mojaPot])

  const izberi = useCallback(
    (sid: string) => !mojeId && nastaviPredogled((x) => (x === sid ? null : sid)),
    [mojeId],
  )

  if (shranjen === undefined) return <NalaganjeStrani besedilo="Odpiram lov …" />

  if (!paket)
    return (
      <div className="grid min-h-dvh place-items-center bg-ozadje p-6">
        <div className="max-w-sm space-y-4 text-center">
          <CloudOff size={40} className="mx-auto text-sivo" />
          <h1 className="text-xl font-extrabold">Lov ni prenesen</h1>
          <p className="text-sivo">
            {naSpletu
              ? 'Prenesi lov in karto, dokler imaš signal ali Wi-Fi.'
              : 'Za prenos potrebuješ signal. Poskusi na zboru.'}
          </p>
          {prenos.faza === 'napaka' && <Opozorilo>{sporociloNapake(prenos.napaka)}</Opozorilo>}
          <Gumb
            polna
            velikost="lg"
            vrsta="zeleni"
            ikona={<Download size={18} />}
            disabled={!naSpletu}
            nalaga={prenos.faza !== 'mirovanje' && prenos.faza !== 'napaka'}
            onClick={() => prenesi().catch(() => undefined)}
          >
            {prenos.faza === 'karta'
              ? `Karta ${Math.round((prenos.opravljeno / Math.max(1, prenos.vseh)) * 100)} %`
              : 'Prenesi lov'}
          </Gumb>
          <Link to={`/lov/${id}`} className="block text-sm font-semibold text-sivo underline">
            Nazaj na lov
          </Link>
        </div>
      </div>
    )

  const zbor = paket.lov.zbor_kraj ? vLatLng(paket.lov.zbor_kraj.coordinates) : null
  const mojeOznaka = linija.find((s) => s.id === fokus)?.oznaka

  return (
    <div className="fixed inset-0 bg-[#2b2f2c]">
      <Karta
        className="h-full w-full"
        odmikSpodaj={230}
        sloji3d={sloji3d}
        ob3d={(id) => id !== 'zbor' && izberi(id)}
      >
        <SlojObmocja geometrija={paket.lovisce?.meja ?? null} />
        {pogon && (
          <SlojPogona
            obmocje={pogon.obmocje}
            potGonjacev={poti.length ? null : pogon.pot_gonjacev}
            smerGonje={pogon.smer_gonje}
            napis={pogon.ime || `Pogon ${pogon.zap_st}`}
          />
        )}
        <SlojZbora tocka={zbor} />
        <SlojPotiGonjacev poti={poti} />
        <SlojStojiscTerena
          stojisca={stojisca}
          izberi={izberi}
          kljucPogleda={`${pogon?.id}:${fokus}:${mojaPotLL.length}`}
          dodatno={mojaPotLL}
        />
        <SlojPolozaja
          polozaj={gps.polozaj}
          cilj={
            mojeId && doCilja !== null && doCilja > 20
              ? ciljTocka
              : mojaPot && !odmikPoti.naStojiscu && doZacetka !== null && doZacetka > 30
                ? zacetekPoti
                : null
          }
        />
      </Karta>

      {/* zgornja vrstica */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex items-start gap-2 p-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
        <Link
          to={`/lov/${id}`}
          aria-label="Nazaj na lov"
          className="pointer-events-auto grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white shadow-senca"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="pointer-events-auto min-w-0 rounded-xl bg-white px-3 py-1.5 shadow-senca">
          <div className="truncate text-[13px] font-bold">{paket.lov.naziv}</div>
          <div className="flex items-center gap-1 text-[11px] text-sivo">
            {naSpletu ? (
              <Wifi size={12} className="text-gozd-600" />
            ) : (
              <CloudOff size={12} className="text-jaz" />
            )}
            {naSpletu ? 'povezano' : 'brez signala'} · podatki {oblikujCas(shranjen.preneseno)}
          </div>
        </div>
      </div>
      {paket.pogoni.length > 1 && (
        <div className="absolute left-2.5 top-[calc(max(0.625rem,env(safe-area-inset-top))+52px)] z-[1000] flex rounded-xl bg-white p-1 shadow-senca">
          {paket.pogoni.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                nastaviIzbranPogon(p.id)
                nastaviPredogled(null)
              }}
              className={clsx(
                'h-8 min-w-[36px] rounded-lg px-2 text-[13px] font-bold',
                p.id === pogon?.id ? 'bg-besedilo text-white' : 'text-sivo',
              )}
            >
              {p.zap_st}
            </button>
          ))}
        </div>
      )}

      {odmikPoti.opozorilo && (
        <div
          role="alert"
          className="absolute inset-x-3 top-[calc(max(0.625rem,env(safe-area-inset-top))+100px)] z-[1100] flex animate-vstop items-center gap-3 rounded-2xl bg-jaz px-4 py-3 text-white shadow-senca"
        >
          <TriangleAlert size={22} className="shrink-0" />
          <div className="text-sm font-semibold">
            Odmaknil si se od svoje poti ({oblikujRazdaljo(odmikPoti.odmik ?? 0)}). Vrni se na oranžno črto.
          </div>
        </div>
      )}
      {odmik.opozorilo && (
        <div
          role="alert"
          className="absolute inset-x-3 top-[calc(max(0.625rem,env(safe-area-inset-top))+100px)] z-[1100] flex animate-vstop items-center gap-3 rounded-2xl bg-jaz px-4 py-3 text-white shadow-senca"
        >
          <TriangleAlert size={22} className="shrink-0" />
          <div className="text-sm font-semibold">
            Odmaknil si se od stojišča ({oblikujRazdaljo(odmik.odmik ?? 0)}). Vrni se na svoje mesto.
          </div>
        </div>
      )}

      {/* spodnja plošča (slog iz dema) */}
      <div className="absolute inset-x-0 bottom-0 z-[1000] mx-auto max-w-[520px] rounded-t-[18px] bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-plosca">
        {fokus && mojeOznaka ? (
          <>
            <p className="mb-2 font-semibold">
              {mojeId ? `Tvoje stojišče ${mojeOznaka}` : `Stojišče ${mojeOznaka} (predogled)`}
              {mojeId &&
                pogon &&
                naStojiscu.get(mojeId) &&
                pogon.razporeditev.find((r) => r.stojisce_pogona_id === mojeId)?.nastavljac_id && (
                  <span className="font-normal text-sivo">
                    {' '}
                    · nastavljač{' '}
                    {imena.get(
                      pogon.razporeditev.find((r) => r.stojisce_pogona_id === mojeId)!.nastavljac_id!,
                    )}
                  </span>
                )}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['Levo', levo, '#1f6fd1'],
                  ['Desno', desno, '#7b3fc4'],
                ] as const
              ).map(([naziv, s, barva]) => (
                <div key={naziv} className="flex items-center gap-2 rounded-xl bg-ozadje px-2 py-1.5">
                  <span
                    className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white"
                    style={{ background: s ? barva : '#b8b2a5' }}
                  >
                    {s?.stojisce.oznaka ?? '–'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-extrabold">
                      {s ? `${naziv} ${oblikujRazdaljo(s.razdalja)}` : `${naziv}: nihče`}
                    </div>
                    <div className="truncate text-[11px] text-sivo">
                      {s
                        ? `${imena.get(naStojiscu.get(s.stojisce.id) ?? '') ?? 'prosto'} · ${stranNeba(s.azimut)} ${Math.round(s.azimut)}°`
                        : 'konec linije'}
                    </div>
                  </div>
                  {s && (
                    <ArrowUp size={19} style={{ transform: `rotate(${s.azimut}deg)` }} aria-hidden="true" />
                  )}
                </div>
              ))}
              <div className="col-span-2 flex items-center gap-2 rounded-xl bg-ozadje px-2 py-1.5">
                <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-pot text-white">
                  <Navigation size={14} />
                </span>
                {gps.polozaj && doCilja !== null && ciljTocka ? (
                  doCilja <= 20 ? (
                    <div className="text-[15px] font-extrabold text-gozd-700">Si na stojišču</div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-extrabold">
                          Do stojišča {oblikujRazdaljo(doCilja)}
                        </div>
                        <div className="text-[11px] text-sivo">
                          smer {stranNeba(azimut(gps.polozaj.tocka, ciljTocka))} · ~{minuteHoje(doCilja)} min
                          hoje · GPS ±{Math.round(gps.polozaj.natancnost)} m
                        </div>
                      </div>
                      <ArrowUp
                        size={19}
                        style={{ transform: `rotate(${azimut(gps.polozaj.tocka, ciljTocka)}deg)` }}
                        aria-hidden="true"
                      />
                    </>
                  )
                ) : (
                  <div className="text-[13px] text-sivo">
                    {gps.napaka ?? (gps.podprto ? 'Čakam na GPS …' : 'GPS ni na voljo.')}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : drugaVloga ? (
          <>
            <p className="mb-2 font-semibold">
              V tem pogonu si {drugaVloga.vloga === 'vodnik_psa' ? 'vodnik psa' : 'gonjač'}
              {mojaPot && <span className="font-normal text-sivo"> · tvoja pot {opisPoti(mojaPot)}</span>}
            </p>
            {mojaPot ? (
              <div className="flex items-center gap-2 rounded-xl bg-ozadje px-2 py-1.5">
                <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-gonjaci text-white">
                  <Navigation size={14} />
                </span>
                {gps.polozaj && doZacetka !== null && odPoti !== null && zacetekPoti ? (
                  odmikPoti.naStojiscu ? (
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-extrabold text-gozd-700">Na svoji poti</div>
                      <div className="text-[11px] text-sivo">
                        odmik {oblikujRazdaljo(odPoti)} · Z je začetek, K konec poti
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-extrabold">
                          Do začetka poti {oblikujRazdaljo(doZacetka)}
                        </div>
                        <div className="text-[11px] text-sivo">
                          smer {stranNeba(azimut(gps.polozaj.tocka, zacetekPoti))} · ~{minuteHoje(doZacetka)}{' '}
                          min hoje
                        </div>
                      </div>
                      <ArrowUp
                        size={19}
                        style={{ transform: `rotate(${azimut(gps.polozaj.tocka, zacetekPoti)}deg)` }}
                        aria-hidden="true"
                      />
                    </>
                  )
                ) : (
                  <div className="text-[13px] text-sivo">
                    {gps.napaka ?? (gps.podprto ? 'Čakam na GPS …' : 'GPS ni na voljo.')}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[13px] text-sivo">
                Vodja ti še ni vrisal poti. Hodi po navodilih vodje gonje.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="mb-2 text-[13px] text-sivo">
              {pogon?.razporeditev_objavljena
                ? 'Nisi razporejen na stojišče. Tapni stojišče za predogled sosedov.'
                : 'Razporeditev še ni objavljena. Tapni stojišče za predogled.'}
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {linija.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => izberi(s.id)}
                  className="h-10 rounded-[10px] border-2 border-rob bg-white text-[17px] font-extrabold"
                >
                  {s.oznaka}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
