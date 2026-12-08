import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { SlojPogona } from '@/karta/pogon'
import { SlojPotiGonjacev, type PotGonjaca } from '@/karta/potiGonjacev'
import { RisbeNaKarti } from '@/karta/Risbe'
import { BARVE_3D, type Sloji3D } from '@/karta/sloji3d'
import { latLngTocke, PrilagodiPogled, SlojObmocja, SlojTock } from '@/karta/sloji'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { imeUdelezenca, useRazporeditev } from '@/podatki/lov'
import { useLovisca } from '@/podatki/lovisce'
import { smerProtiPogonu, vLatLng, type Crta } from '@/lib/geo'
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
      vidni.flatMap((p) => {
        const gonja = [
          ...poti
            .filter((x) => (razp.data ?? []).some((r) => r.id === x.id && r.pogon_id === p.id))
            .flatMap((x) => x.pot.coordinates.map(vLatLng)),
          ...(p.pot_gonjacev?.coordinates.flat().map(vLatLng) ?? []),
        ]
        const obmocje = p.obmocje?.coordinates[0]?.map(vLatLng) ?? []
        return p.stojisca.map((s) => {
          const polozaj = latLngTocke(s.polozaj)
          return { id: s.id, polozaj, besedilo: s.oznaka, smer: smerProtiPogonu(polozaj, gonja, obmocje) }
        })
      }),
    [vidni, poti, razp.data],
  )

  const sloji3d = useMemo<Sloji3D>(
    () => ({
      tocke: [
        ...oznake.map((o) => ({ id: o.id, polozaj: o.polozaj, besedilo: o.besedilo })),
        ...(lov.zbor_kraj
          ? [
              {
                id: 'zbor',
                polozaj: latLngTocke(lov.zbor_kraj),
                besedilo: '',
                barva: BARVE_3D.zbor,
                zastava: true,
              },
            ]
          : []),
      ],
      crte: [
        ...poti.map((p) => ({
          tocke: p.pot.coordinates.map(vLatLng),
          barva: p.vodnikPsa ? BARVE_3D.vodnikPsa : BARVE_3D.gonja,
          debelina: p.jaz ? 2 : 1.3,
        })),
        ...vidni.flatMap((p) =>
          (p.pot_gonjacev?.coordinates ?? []).map((c) => ({ tocke: c.map(vLatLng), barva: BARVE_3D.gonja })),
        ),
      ],
      obmocja: [
        ...vidni
          .filter((p) => p.obmocje)
          .map((p) => ({ obroc: p.obmocje!.coordinates[0]!.map(vLatLng), barva: BARVE_3D.gonja })),
        ...(meja?.coordinates[0]?.[0]
          ? [{ obroc: meja.coordinates[0][0].map(vLatLng), barva: BARVE_3D.meja }]
          : []),
      ],
      fokus: okvirLova ? okvirLova.coordinates.map(vLatLng) : undefined,
    }),
    [oznake, poti, vidni, lov.zbor_kraj, meja, okvirLova],
  )

  return (
    <div className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-2xl sm:border sm:border-rob/70 sm:shadow-kartica">
      <Karta className="h-[calc(100dvh-260px)] min-h-[440px]" sloji3d={sloji3d}>
        <SlojObmocja geometrija={meja} prilagodi={!okvirLova} />
        <PrilagodiPogled geometrija={okvirLova} maxZoom={17} />
        {vidni.map((p) => (
          <SlojPogona
            key={p.id}
            obmocje={p.obmocje}
            potGonjacev={p.pot_gonjacev}
            smerGonje={p.smer_gonje}
            poudarjeno={izbran !== 'vsi' || pogoni.length === 1}
            napis={p.ime || `Pogon ${p.zap_st}`}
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
