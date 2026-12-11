import { clsx } from 'clsx'
import { ArrowLeft, CloudOff, Download, TriangleAlert, Wifi } from 'lucide-react'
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
  oblikujRazdaljo,
  razdalja,
  razdaljaDoCrte,
  smerProtiPogonu,
  sosedje,
  vLatLng,
  type LatLng,
} from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { shranjenUporabnik } from '@/lib/supabase'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo } from '@/ui/Kartica'
import { NalaganjeStrani } from '@/ui/Vrtavka'
import { PloscaTerena, type VsebinaPlosce } from './PloscaTerena'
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

  // karta se umika le strnjeni plošči; drobne spremembe višine ne premikajo kamere
  const [odmikPlosce, nastaviOdmikPlosce] = useState(170)
  const nastaviVisinoPlosce = useCallback(
    (px: number) => nastaviOdmikPlosce((prej) => (Math.abs(prej - px) >= 8 ? px : prej)),
    [],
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
  const nastavljacId =
    mojeId && naStojiscu.get(mojeId)
      ? pogon?.razporeditev.find((r) => r.stojisce_pogona_id === mojeId)?.nastavljac_id
      : null
  const vsebinaPlosce: VsebinaPlosce =
    fokus && mojeOznaka
      ? {
          vrsta: 'stojisce',
          oznaka: mojeOznaka,
          predogled: !mojeId,
          nastavljac: nastavljacId ? (imena.get(nastavljacId) ?? null) : null,
          levo,
          desno,
          imeNa: (sid) => imena.get(naStojiscu.get(sid) ?? ''),
          cilj: {
            razdalja: doCilja,
            smer: gps.polozaj && ciljTocka ? azimut(gps.polozaj.tocka, ciljTocka) : null,
          },
        }
      : drugaVloga
        ? {
            vrsta: 'gonja',
            vodnikPsa: drugaVloga.vloga === 'vodnik_psa',
            opisPoti: mojaPot ? opisPoti(mojaPot) : null,
            naPoti: odmikPoti.naStojiscu && gps.polozaj !== null,
            odPoti,
            cilj: {
              razdalja: doZacetka,
              smer: gps.polozaj && zacetekPoti ? azimut(gps.polozaj.tocka, zacetekPoti) : null,
            },
          }
        : { vrsta: 'nerazporejen', objavljena: !!pogon?.razporeditev_objavljena, linija, izberi }

  return (
    <div className="fixed inset-0 bg-[#2b2f2c]">
      <Karta
        className="h-full w-full"
        odmikSpodaj={odmikPlosce}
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
          odmikSpodaj={odmikPlosce}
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
                'h-11 min-w-[44px] rounded-lg px-2 text-[13px] font-bold',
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

      <PloscaTerena vsebina={vsebinaPlosce} gps={gps} obVisini={nastaviVisinoPlosce} />
    </div>
  )
}
