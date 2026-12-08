import { clsx } from 'clsx'
import L from 'leaflet'
import { Circle, Minus, Pentagon, Type, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSeja } from '@/auth/Seja'
import { VIDNOST } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { dolzina, oblikujRazdaljo, povrsinaHa, vEwkt, vLatLng, type Geometrija } from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { useOdstraniRisbo, useRisbe, useShraniRisbo, type CiljRisb, type Risba } from '@/podatki/porocilo'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { useObvestila } from '@/ui/Obvestila'
import { Besedilo, Izbira, Vnos } from '@/ui/Polja'
import { useKarta } from './Karta'
import { Risanje } from './Risanje'
import { KlikNaKarto } from './sloji'

export const BARVE_RISB = [
  '#d6302b',
  '#ff6b1a',
  '#f5c400',
  '#1d7a3e',
  '#0a84ff',
  '#7b3fc4',
  '#1d2320',
  '#ffffff',
] as const

function izmera(g: Geometrija | null): string | null {
  if (!g) return null
  if (g.type === 'LineString') return `Dolžina ${oblikujRazdaljo(dolzina(g.coordinates.map(vLatLng)))}`
  if (g.type === 'Polygon') {
    const obroc = g.coordinates[0]?.map(vLatLng) ?? []
    const ha = povrsinaHa(obroc)
    return `Površina ${ha < 1 ? `${Math.round(ha * 10000).toLocaleString('sl-SI')} m²` : `${ha.toLocaleString('sl-SI', { maximumFractionDigits: 1 })} ha`} · obod ${oblikujRazdaljo(dolzina([...obroc]))}`
  }
  return null
}

/** Izris risb (točke z oznako, črte, poligoni, besedila); klik odpre podrobnosti. */
export function SlojRisb({ risbe, ob }: { risbe: Risba[]; ob?: (r: Risba) => void }) {
  const map = useKarta()
  const obRef = useRef(ob)
  obRef.current = ob
  useEffect(() => {
    const skupina = L.layerGroup().addTo(map)
    for (const r of risbe) {
      const slog = { color: r.barva, weight: 3, opacity: 0.95, fillColor: r.barva, fillOpacity: 0.15 }
      let sloj: L.Layer
      if (r.geom.type === 'Point') {
        const [lat, lng] = vLatLng(r.geom.coordinates)
        sloj =
          r.tip === 'besedilo'
            ? L.marker([lat, lng], {
                icon: L.divIcon({
                  className: '',
                  iconSize: [0, 0],
                  html: `<span style="position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font:800 14px system-ui;color:${r.barva};text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 4px #fff">${(r.ime ?? '').replace(/[<>&"]/g, '')}</span>`,
                }),
              })
            : L.circleMarker([lat, lng], {
                radius: 8,
                color: '#fff',
                weight: 2.5,
                fillColor: r.barva,
                fillOpacity: 1,
              })
      } else {
        sloj = L.geoJSON(r.geom as GeoJSON.GeoJsonObject, { style: slog })
      }
      if (r.ime && r.tip !== 'besedilo')
        (sloj as L.Path).bindTooltip(r.ime, { className: 'oznaka', direction: 'top' })
      sloj.on('click', () => obRef.current?.(r))
      skupina.addLayer(sloj)
    }
    return () => {
      skupina.remove()
    }
  }, [map, risbe])
  return null
}

type Orodje = 'tocka' | 'crta' | 'poligon' | 'besedilo'

/**
 * Risbe lova ali lovišča: prikaz, orodna vrstica (točka, črta, območje, besedilo), merjenje
 * med risanjem in shranjevanje z imenom, barvo in vidnostjo.
 */
export function RisbeNaKarti({
  cilj,
  lahkoRise,
  jeVodstvo,
  orodjaZgoraj = false,
}: {
  cilj: CiljRisb
  lahkoRise: boolean
  jeVodstvo: boolean
  /** Orodja zgoraj levo (kadar spodnji rob zakriva plošča). */
  orodjaZgoraj?: boolean
}) {
  const risbe = useRisbe(cilj)
  const [orodje, nastaviOrodje] = useState<Orodje | null>(null)
  const [osnutek, nastaviOsnutek] = useState<Geometrija | null>(null)
  const [odprta, nastaviOdprta] = useState<Risba | null>(null)
  const [shranjujem, nastaviShranjujem] = useState<Geometrija | null>(null)

  return (
    <>
      <SlojRisb risbe={risbe.data ?? []} ob={(r) => !orodje && nastaviOdprta(r)} />
      {lahkoRise && (
        <div
          className={clsx(
            'absolute left-3 z-[1000] flex gap-1 rounded-xl bg-white p-1 shadow-senca',
            orodjaZgoraj ? 'top-3' : 'bottom-[calc(16px+env(safe-area-inset-bottom))]',
            orodje && orodjaZgoraj && 'top-20',
          )}
        >
          {(
            [
              ['tocka', 'Točka', <Circle key="t" size={17} />],
              ['crta', 'Črta in merjenje razdalje', <Minus key="c" size={17} />],
              ['poligon', 'Območje in merjenje površine', <Pentagon key="p" size={17} />],
              ['besedilo', 'Besedilo', <Type key="b" size={17} />],
            ] as const
          ).map(([o, oznaka, ikona]) => (
            <button
              key={o}
              type="button"
              aria-label={oznaka}
              title={oznaka}
              aria-pressed={orodje === o}
              onClick={() => {
                nastaviOsnutek(null)
                nastaviOrodje((x) => (x === o ? null : o))
              }}
              className={clsx(
                'grid h-10 w-10 place-items-center rounded-lg',
                orodje === o ? 'bg-besedilo text-white' : 'hover:bg-pesek-100',
              )}
            >
              {ikona}
            </button>
          ))}
        </div>
      )}
      {(orodje === 'crta' || orodje === 'poligon') && (
        <Risanje
          key={orodje}
          oblika={orodje === 'crta' ? 'Line' : 'Polygon'}
          ob={nastaviOsnutek}
          barva="#d6302b"
        />
      )}
      {(orodje === 'tocka' || orodje === 'besedilo') && (
        <KlikNaKarto
          ob={([lat, lng]) => {
            nastaviShranjujem({ type: 'Point', coordinates: [lng, lat] })
          }}
        />
      )}
      {orodje && (
        <div className="absolute inset-x-3 top-3 z-[1000] mx-auto flex max-w-lg animate-vstop items-center gap-3 rounded-2xl bg-besedilo px-4 py-3 text-sm text-white shadow-senca">
          <span className="flex-1 font-medium">
            {izmera(osnutek) ??
              (orodje === 'tocka' || orodje === 'besedilo'
                ? 'Klikni na karto.'
                : orodje === 'crta'
                  ? 'Klikaj točke, zaključi z dvojnim klikom.'
                  : 'Obkroži območje, zaključi na prvi točki.')}
          </span>
          {osnutek && (
            <Gumb velikost="sm" vrsta="zeleni" onClick={() => nastaviShranjujem(osnutek)}>
              Shrani
            </Gumb>
          )}
          <button
            type="button"
            aria-label="Končaj risanje"
            onClick={() => nastaviOrodje(null)}
            className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"
          >
            <X size={18} />
          </button>
        </div>
      )}
      {shranjujem && orodje && (
        <ObrazecRisbe
          cilj={cilj}
          tip={orodje}
          geom={shranjujem}
          zapri={(uspeh) => {
            nastaviShranjujem(null)
            if (uspeh) {
              nastaviOrodje(null)
              nastaviOsnutek(null)
            }
          }}
        />
      )}
      {odprta && (
        <PodrobnostiRisbe
          cilj={cilj}
          risba={odprta}
          jeVodstvo={jeVodstvo}
          zapri={() => nastaviOdprta(null)}
        />
      )}
    </>
  )
}

function ObrazecRisbe({
  cilj,
  tip,
  geom,
  risba,
  zapri,
}: {
  cilj: CiljRisb
  tip: Orodje
  geom: Geometrija
  risba?: Risba
  zapri: (uspeh: boolean) => void
}) {
  const [v, nastavi] = useState({
    ime: risba?.ime ?? '',
    opomba: risba?.opomba ?? '',
    barva: risba?.barva ?? (BARVE_RISB[0] as string),
    vidnost: risba?.vidnost ?? ('vsi' as Enums<'vidnost'>),
  })
  const shrani = useShraniRisbo(cilj)
  const obvestila = useObvestila()
  const meritev = izmera(geom)
  return (
    <Dialog
      odprt
      zapri={() => zapri(false)}
      naslov={risba ? 'Uredi risbo' : 'Nova risba'}
      opis={meritev ?? undefined}
      noga={
        <>
          <Gumb vrsta="sekundarni" onClick={() => zapri(false)}>
            Prekliči
          </Gumb>
          <Gumb
            nalaga={shrani.isPending}
            disabled={tip === 'besedilo' && !v.ime.trim()}
            onClick={() =>
              shrani.mutate(
                {
                  id: risba?.id,
                  tip: { tocka: 'tocka', crta: 'crta', poligon: 'poligon', besedilo: 'besedilo' }[
                    tip
                  ] as Enums<'tip_risbe'>,
                  geom: vEwkt(geom),
                  ime: v.ime.trim() || null,
                  opomba: v.opomba.trim() || null,
                  barva: v.barva,
                  vidnost: v.vidnost,
                },
                {
                  onSuccess: () => {
                    obvestila.uspeh('Risba je shranjena.')
                    zapri(true)
                  },
                  onError: (e) => obvestila.napaka(sporociloNapake(e)),
                },
              )
            }
          >
            Shrani
          </Gumb>
        </>
      }
    >
      <div className="space-y-4">
        <Vnos
          oznaka={tip === 'besedilo' ? 'Besedilo' : 'Ime'}
          value={v.ime}
          onChange={(e) => nastavi({ ...v, ime: e.target.value })}
          obvezno={tip === 'besedilo'}
          placeholder={tip === 'tocka' ? 'npr. Nevarno: pašnik' : undefined}
        />
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Barva</legend>
          <div className="flex flex-wrap gap-2">
            {BARVE_RISB.map((b) => (
              <button
                key={b}
                type="button"
                aria-label={`Barva ${b}`}
                aria-pressed={v.barva === b}
                onClick={() => nastavi({ ...v, barva: b })}
                className={clsx(
                  'h-9 w-9 rounded-full border-2',
                  v.barva === b ? 'border-besedilo ring-2 ring-besedilo ring-offset-2' : 'border-rob',
                )}
                style={{ background: b }}
              />
            ))}
          </div>
        </fieldset>
        <Izbira
          oznaka="Kdo vidi"
          value={v.vidnost}
          onChange={(e) => nastavi({ ...v, vidnost: e.target.value as Enums<'vidnost'> })}
        >
          {(Object.keys(VIDNOST) as Enums<'vidnost'>[]).map((x) => (
            <option key={x} value={x}>
              {VIDNOST[x]}
            </option>
          ))}
        </Izbira>
        <Besedilo
          oznaka="Opomba"
          rows={2}
          value={v.opomba}
          onChange={(e) => nastavi({ ...v, opomba: e.target.value })}
        />
      </div>
    </Dialog>
  )
}

function PodrobnostiRisbe({
  cilj,
  risba,
  jeVodstvo,
  zapri,
}: {
  cilj: CiljRisb
  risba: Risba
  jeVodstvo: boolean
  zapri: () => void
}) {
  const { uporabnik } = useSeja()
  const odstrani = useOdstraniRisbo(cilj)
  const obvestila = useObvestila()
  const [urejam, nastaviUrejam] = useState(false)
  const lahko = risba.ustvaril === uporabnik?.id || jeVodstvo
  if (urejam)
    return (
      <ObrazecRisbe
        cilj={cilj}
        tip={risba.tip as Orodje}
        geom={risba.geom}
        risba={risba}
        zapri={() => zapri()}
      />
    )
  return (
    <Dialog
      odprt
      zapri={zapri}
      naslov={risba.ime || 'Risba'}
      opis={[izmera(risba.geom), VIDNOST[risba.vidnost]].filter(Boolean).join(' · ')}
      sirina="sm"
      noga={
        lahko && (
          <>
            <Gumb
              vrsta="nevarni"
              className="sm:mr-auto"
              nalaga={odstrani.isPending}
              onClick={() =>
                odstrani.mutate(risba.id, {
                  onSuccess: () => (obvestila.uspeh('Risba je odstranjena.'), zapri()),
                  onError: (e) => obvestila.napaka(sporociloNapake(e)),
                })
              }
            >
              Odstrani
            </Gumb>
            <Gumb onClick={() => nastaviUrejam(true)}>Uredi</Gumb>
          </>
        )
      }
    >
      {risba.opomba ? (
        <p className="whitespace-pre-line text-[15px]">{risba.opomba}</p>
      ) : (
        <p className="text-sm text-sivo">Brez opombe.</p>
      )}
    </Dialog>
  )
}
