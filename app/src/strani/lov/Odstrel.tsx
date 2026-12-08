import { Crosshair, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useSeja } from '@/auth/Seja'
import { oblikujCas, SPOL } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { tockaEwkt } from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { imeUdelezenca } from '@/podatki/lov'
import {
  STAROSTNI_RAZREDI,
  useDogodki,
  useOdstraniDogodek,
  useShraniDogodek,
  VRSTE_DIVJADI,
} from '@/podatki/porocilo'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { Kartica, PraznoStanje } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Besedilo, Izbira, Segment } from '@/ui/Polja'
import { useLovKontekst } from './Lov'

export default function Odstrel() {
  const { lov, pogoni, udelezba, moja, jeVodstvoLova, zaklenjen } = useLovKontekst()
  const { uporabnik } = useSeja()
  const dogodki = useDogodki(lov.id)
  const odstrani = useOdstraniDogodek(lov.id)
  const obvestila = useObvestila()
  const [nov, nastaviNov] = useState(false)
  const odstreli = (dogodki.data ?? []).filter((d) => d.tip === 'odstrel')
  const imena = useMemo(() => new Map(udelezba.map((u) => [u.id, imeUdelezenca(u)])), [udelezba])
  const povzetek = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of odstreli) m.set(d.vrsta ?? 'drugo', (m.get(d.vrsta ?? 'drugo') ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [odstreli])
  const lahkoVpise = !zaklenjen && (!!moja || jeVodstvoLova)

  return (
    <div className="space-y-5">
      {!!povzetek.length && (
        <div className="flex flex-wrap gap-2">
          {povzetek.map(([vrsta, n]) => (
            <div key={vrsta} className="rounded-2xl border border-rob/70 bg-white px-4 py-2.5 shadow-kartica">
              <div className="text-2xl font-extrabold tabular-nums">{n}</div>
              <div className="text-[13px] capitalize text-sivo">{vrsta}</div>
            </div>
          ))}
        </div>
      )}
      <Kartica>
        <div className="flex items-center justify-between border-b border-rob/60 px-4 py-3 sm:px-5">
          <h2 className="text-[15px] font-bold">Zbir odstrela</h2>
          {lahkoVpise && (
            <Gumb velikost="sm" ikona={<Plus size={16} />} onClick={() => nastaviNov(true)}>
              Vpiši odstrel
            </Gumb>
          )}
        </div>
        {!odstreli.length ? (
          <PraznoStanje
            ikona={<Crosshair size={26} />}
            naslov="Ni vpisanega odstrela"
            opis="Strelec ali vodja vpiše vrsto, spol, starost, pogon in kraj."
          />
        ) : (
          <ul className="divide-y divide-rob/60">
            {odstreli.map((d, i) => {
              const pogon = pogoni.find((p) => p.id === d.pogon_id)
              const lahko = !zaklenjen && (d.ustvaril === uporabnik?.id || jeVodstvoLova)
              return (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="w-6 text-right text-sm tabular-nums text-sivo">{i + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold capitalize">
                      {d.vrsta}
                      {d.spol && d.spol !== 'neznano' && (
                        <span className="font-normal normal-case text-sivo">
                          {' '}
                          · {SPOL[d.spol].toLowerCase()}
                        </span>
                      )}
                      {d.starostni_razred && (
                        <span className="font-normal normal-case text-sivo"> · {d.starostni_razred}</span>
                      )}
                    </div>
                    <div className="text-[13px] text-sivo">
                      {[
                        d.udelezba_id && imena.get(d.udelezba_id),
                        pogon && (pogon.ime || `pogon ${pogon.zap_st}`),
                        oblikujCas(d.cas),
                        d.polozaj && 'kraj zabeležen',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {d.opomba && <div className="mt-0.5 text-[13px]">{d.opomba}</div>}
                  </div>
                  {lahko && (
                    <button
                      type="button"
                      aria-label="Odstrani vpis"
                      onClick={() =>
                        odstrani.mutate(d.id, { onError: (e) => obvestila.napaka(sporociloNapake(e)) })
                      }
                      className="grid h-9 w-9 place-items-center rounded-lg text-sivo hover:bg-black/5 hover:text-jaz"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Kartica>
      {nov && <NovOdstrel zapri={() => nastaviNov(false)} />}
    </div>
  )
}

function NovOdstrel({ zapri }: { zapri: () => void }) {
  const { lov, pogoni, udelezba, moja, jeVodstvoLova } = useLovKontekst()
  const shrani = useShraniDogodek(lov.id)
  const obvestila = useObvestila()
  const [v, nastavi] = useState({
    vrsta: VRSTE_DIVJADI[0] as string,
    spol: 'neznano' as Enums<'spol_divjadi'>,
    starost: '',
    pogon: pogoni.find((p) => p.zacetek && !p.konec)?.id ?? pogoni[0]?.id ?? '',
    strelec: moja?.id ?? '',
    opomba: '',
  })
  const [polozaj, nastaviPolozaj] = useState<[number, number] | null>(null)
  const [iscem, nastaviIskanje] = useState(false)

  function zabeleziKraj() {
    nastaviIskanje(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        nastaviPolozaj([p.coords.latitude, p.coords.longitude])
        nastaviIskanje(false)
      },
      () => {
        nastaviIskanje(false)
        obvestila.napaka('Lokacije ni bilo mogoče dobiti.')
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  function poslji(e: FormEvent) {
    e.preventDefault()
    shrani.mutate(
      {
        tip: 'odstrel',
        vrsta: v.vrsta,
        spol: v.spol,
        starostni_razred: v.starost || null,
        pogon_id: v.pogon || null,
        udelezba_id: v.strelec || null,
        opomba: v.opomba.trim() || null,
        polozaj: polozaj ? tockaEwkt(polozaj[0], polozaj[1]) : null,
      },
      {
        onSuccess: () => (obvestila.uspeh('Odstrel je vpisan.'), zapri()),
        onError: (e) => obvestila.napaka(sporociloNapake(e)),
      },
    )
  }

  return (
    <Dialog
      odprt
      zapri={zapri}
      naslov="Vpiši odstrel"
      noga={
        <>
          <Gumb vrsta="sekundarni" onClick={zapri}>
            Prekliči
          </Gumb>
          <Gumb type="submit" form="obrazec-odstrel" nalaga={shrani.isPending}>
            Shrani
          </Gumb>
        </>
      }
    >
      <form id="obrazec-odstrel" onSubmit={poslji} className="space-y-4">
        <Izbira oznaka="Vrsta" value={v.vrsta} onChange={(e) => nastavi({ ...v, vrsta: e.target.value })}>
          {VRSTE_DIVJADI.map((x) => (
            <option key={x} value={x}>
              {x[0]!.toUpperCase() + x.slice(1)}
            </option>
          ))}
        </Izbira>
        <div>
          <div className="mb-1.5 text-sm font-semibold">Spol</div>
          <Segment
            oznaka="Spol"
            vrednost={v.spol}
            ob={(spol) => nastavi({ ...v, spol })}
            moznosti={(['m', 'z', 'neznano'] as const).map((x) => ({ vrednost: x, oznaka: SPOL[x] }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Izbira
            oznaka="Starost"
            value={v.starost}
            onChange={(e) => nastavi({ ...v, starost: e.target.value })}
          >
            <option value="">Ni določena</option>
            {STAROSTNI_RAZREDI.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </Izbira>
          <Izbira oznaka="Pogon" value={v.pogon} onChange={(e) => nastavi({ ...v, pogon: e.target.value })}>
            <option value="">Ni določen</option>
            {pogoni.map((p) => (
              <option key={p.id} value={p.id}>
                {p.ime || `Pogon ${p.zap_st}`}
              </option>
            ))}
          </Izbira>
        </div>
        <Izbira
          oznaka="Strelec"
          value={v.strelec}
          onChange={(e) => nastavi({ ...v, strelec: e.target.value })}
          disabled={!jeVodstvoLova}
        >
          {(jeVodstvoLova ? udelezba.filter((u) => u.odgovor === 'pridem') : moja ? [moja] : []).map((u) => (
            <option key={u.id} value={u.id}>
              {imeUdelezenca(u)}
            </option>
          ))}
        </Izbira>
        <div className="flex items-center gap-3">
          <Gumb
            vrsta="sekundarni"
            velikost="sm"
            ikona={<Crosshair size={16} />}
            nalaga={iscem}
            onClick={zabeleziKraj}
          >
            {polozaj ? 'Kraj zabeležen' : 'Zabeleži kraj (GPS)'}
          </Gumb>
          {polozaj && (
            <span className="text-[13px] tabular-nums text-sivo">
              {polozaj[0].toFixed(5)}, {polozaj[1].toFixed(5)}
            </span>
          )}
        </div>
        <Besedilo
          oznaka="Opomba"
          rows={2}
          value={v.opomba}
          onChange={(e) => nastavi({ ...v, opomba: e.target.value })}
          placeholder="npr. teža, številka znamke"
        />
      </form>
    </Dialog>
  )
}
