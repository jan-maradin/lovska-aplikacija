import { useMemo, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { SlojPogona } from '@/karta/pogon'
import { opisPoti, SlojPotiGonjacev, type PotGonjaca } from '@/karta/potiGonjacev'
import { Risanje } from '@/karta/Risanje'
import { latLngTocke, PrilagodiPogled, SlojTock } from '@/karta/sloji'
import { vEwkt, type Crta, type Geometrija } from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { useShraniPotGonjaca, type Pogon, type Razporeditev } from '@/podatki/lov'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { useObvestila } from '@/ui/Obvestila'

const jeCrta = (g: unknown): g is Crta => !!g && typeof g === 'object' && (g as Crta).type === 'LineString'

/**
 * Risanje poti enega gonjača: na karti so območje pogona, stojišča in poti drugih gonjačev,
 * da vodja razporedi gonjače po pogonu brez lukenj in prekrivanja.
 */
export function PotGonjacaDialog({
  lov,
  pogon,
  vrstica,
  vrstice,
  imena,
  zapri,
}: {
  lov: string
  pogon: Pogon
  vrstica: Razporeditev
  vrstice: Razporeditev[]
  imena: Map<string, string>
  zapri: () => void
}) {
  const shrani = useShraniPotGonjaca(lov)
  const obvestila = useObvestila()
  const zacetna = jeCrta(vrstica.pot) ? vrstica.pot : null
  const [osnutek, nastaviOsnutek] = useState<Geometrija | null>(zacetna)
  const [znova, nastaviZnova] = useState(false)
  const ime = imena.get(vrstica.udelezba_id) ?? 'Gonjač'

  const drugi = useMemo<PotGonjaca[]>(
    () =>
      vrstice
        .filter((r) => r.id !== vrstica.id && jeCrta(r.pot))
        .map((r) => ({
          id: r.id,
          ime: imena.get(r.udelezba_id) ?? '',
          pot: r.pot as Crta,
          vodnikPsa: r.vloga === 'vodnik_psa',
        })),
    [vrstice, vrstica.id, imena],
  )
  const stojisca = useMemo(
    () => pogon.stojisca.map((s) => ({ id: s.id, polozaj: latLngTocke(s.polozaj), besedilo: s.oznaka })),
    [pogon.stojisca],
  )
  const opravljeno = (s: string) => ({
    onSuccess: () => (obvestila.uspeh(s), zapri()),
    onError: (e: unknown) => obvestila.napaka(sporociloNapake(e)),
  })

  return (
    <Dialog
      odprt
      zapri={zapri}
      sirina="lg"
      naslov={`Pot: ${ime}`}
      opis={
        osnutek && jeCrta(osnutek)
          ? `${opisPoti(osnutek)}. Oglišča lahko premikaš.`
          : 'Klikaj točke od začetka do konca gonje, zaključi z dvojnim klikom. Poti drugih so črtkane.'
      }
      noga={
        <>
          {zacetna && !znova && (
            <Gumb vrsta="sekundarni" onClick={() => (nastaviOsnutek(null), nastaviZnova(true))}>
              Nariši znova
            </Gumb>
          )}
          {zacetna && (
            <Gumb
              vrsta="nevarni"
              className="sm:mr-auto"
              nalaga={shrani.isPending}
              onClick={() =>
                shrani.mutate({ razporeditev: vrstica.id, pot: null }, opravljeno('Pot je odstranjena.'))
              }
            >
              Odstrani pot
            </Gumb>
          )}
          <Gumb vrsta="sekundarni" onClick={zapri}>
            Prekliči
          </Gumb>
          <Gumb
            disabled={!osnutek || !jeCrta(osnutek) || osnutek.coordinates.length < 2}
            nalaga={shrani.isPending}
            onClick={() =>
              osnutek &&
              jeCrta(osnutek) &&
              shrani.mutate(
                { razporeditev: vrstica.id, pot: vEwkt(osnutek) },
                opravljeno(`Pot za ${ime} je shranjena.`),
              )
            }
          >
            Shrani pot
          </Gumb>
        </>
      }
    >
      <Karta className="h-[60dvh] min-h-[360px] rounded-xl">
        <PrilagodiPogled
          geometrija={zacetna ?? pogon.obmocje ?? pogon.stojisca[0]?.polozaj ?? null}
          maxZoom={16}
        />
        <SlojPogona obmocje={pogon.obmocje} potGonjacev={null} smerGonje={pogon.smer_gonje} />
        <SlojTock tocke={stojisca} />
        <SlojPotiGonjacev poti={drugi} />
        <Risanje
          key={znova ? 'znova' : 'uredi'}
          oblika="Line"
          zacetna={znova ? null : zacetna}
          ob={nastaviOsnutek}
        />
      </Karta>
    </Dialog>
  )
}
