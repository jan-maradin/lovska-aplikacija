import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { clsx } from 'clsx'
import { Dices, Eye, EyeOff, Footprints, GripVertical, Lock, LockOpen, Route, Shuffle, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { VLOGA_LOVA } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { sporociloNapake } from '@/lib/napake'
import { pogledPogona, type UdelezenecZaRazporeditev } from '@/lib/razporeditev'
import { opisPoti } from '@/karta/potiGonjacev'
import { latLngTocke } from '@/karta/sloji'
import type { Crta } from '@/lib/geo'
import {
  imeUdelezenca,
  useDodeli,
  useNastavljac,
  useObjaviRazporeditev,
  useOdstraniRazporeditev,
  useRazporeditev,
  useZaklepStojisca,
  useZreb,
} from '@/podatki/lov'
import { Gumb } from '@/ui/Gumb'
import { Kartica, Opozorilo, PraznoStanje, Znacka } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'
import { Segment } from '@/ui/Polja'
import { useLovKontekst } from './Lov'
import { MojeStojisce } from './MojeStojisce'
import { PotGonjacaDialog } from './PotGonjaca'

const jeCrta = (g: unknown): g is Crta => !!g && typeof g === 'object' && (g as Crta).type === 'LineString'

export default function Razporeditev() {
  const { lov, pogoni, udelezba, jeVodstvoLova, zaklenjen } = useLovKontekst()
  const [izbranPogon, nastaviIzbranPogon] = useState(pogoni[0]?.id ?? '')
  const pogon = pogoni.find((p) => p.id === izbranPogon) ?? pogoni[0]
  const razp = useRazporeditev(
    lov.id,
    pogoni.map((p) => p.id),
  )
  const imena = useMemo(() => new Map(udelezba.map((u) => [u.id, imeUdelezenca(u)])), [udelezba])

  if (!pogon)
    return (
      <Kartica>
        <PraznoStanje naslov="Ni pogonov" opis="Najprej dodaj pogone in stojišča." />
      </Kartica>
    )
  if (!jeVodstvoLova)
    return (
      <div className="space-y-5">
        <MojeStojisce />
        <SeznamRazporeditve
          imena={imena}
          vrstice={razp.data?.filter((r) => r.pogon_id === pogon.id) ?? []}
          pogonId={pogon.id}
          izbira={pogoni.length > 1 ? <IzbiraPogona vrednost={pogon.id} ob={nastaviIzbranPogon} /> : null}
        />
      </div>
    )

  return (
    <UrejanjeRazporeditve
      key={pogon.id}
      pogonId={pogon.id}
      izbira={pogoni.length > 1 ? <IzbiraPogona vrednost={pogon.id} ob={nastaviIzbranPogon} /> : null}
      vrstice={razp.data?.filter((r) => r.pogon_id === pogon.id) ?? []}
      imena={imena}
      zaklenjen={zaklenjen}
      nalaga={razp.isLoading}
    />
  )
}

function IzbiraPogona({ vrednost, ob }: { vrednost: string; ob: (id: string) => void }) {
  const { pogoni } = useLovKontekst()
  return (
    <Segment
      oznaka="Pogon"
      velikost="sm"
      vrednost={vrednost}
      ob={ob}
      moznosti={pogoni.map((p) => ({ vrednost: p.id, oznaka: p.ime || `Pogon ${p.zap_st}` }))}
    />
  )
}

function SeznamRazporeditve({
  pogonId,
  vrstice,
  imena,
  izbira,
}: {
  pogonId: string
  vrstice: { stojisce_pogona_id: string | null; udelezba_id: string; vloga: Enums<'vloga_lova'> }[]
  imena: Map<string, string>
  izbira: ReactNode
}) {
  const { pogoni, moja } = useLovKontekst()
  const pogon = pogoni.find((p) => p.id === pogonId)!
  if (!pogon.razporeditev_objavljena)
    return (
      <>
        {izbira}
        <Opozorilo ton="modra" className="mt-3">
          Razporeditev tega pogona še ni objavljena. Vodja jo objavi na zboru po žrebu.
        </Opozorilo>
      </>
    )
  const naStojiscu = new Map(
    vrstice.filter((v) => v.stojisce_pogona_id).map((v) => [v.stojisce_pogona_id!, v.udelezba_id]),
  )
  const gonjaci = vrstice.filter((v) => v.vloga !== 'strelec')
  return (
    <Kartica>
      {izbira && <div className="border-b border-rob/60 p-3">{izbira}</div>}
      <ul className="divide-y divide-rob/60">
        {pogon.stojisca.map((s) => {
          const u = naStojiscu.get(s.id)
          const jaz = u && u === moja?.id
          return (
            <li key={s.id} className={clsx('flex items-center gap-3 px-4 py-2.5 sm:px-5', jaz && 'bg-jaz/5')}>
              <span
                className={clsx(
                  'grid h-9 w-9 place-items-center rounded-full text-sm font-extrabold text-white',
                  jaz ? 'bg-jaz' : 'bg-besedilo',
                )}
              >
                {s.oznaka}
              </span>
              <span className={clsx('flex-1', u ? 'font-semibold' : 'text-sivo')}>
                {u ? imena.get(u) : 'prosto'}
              </span>
              {jaz && <Znacka ton="rdeca">Ti</Znacka>}
            </li>
          )
        })}
      </ul>
      {!!gonjaci.length && (
        <div className="border-t border-rob/60 px-4 py-3 text-sm sm:px-5">
          <span className="font-semibold">Gonja: </span>
          {gonjaci.map((g) => imena.get(g.udelezba_id)).join(', ')}
        </div>
      )}
    </Kartica>
  )
}

function Oseba({ u, izbran, ob }: { u: UdelezenecZaRazporeditev; izbran: boolean; ob: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `oseba:${u.id}` })
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      type="button"
      onClick={ob}
      aria-pressed={izbran}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={clsx(
        'flex h-10 touch-none items-center gap-1.5 rounded-xl border pl-1.5 pr-3 text-sm font-semibold shadow-kartica transition-colors',
        izbran ? 'border-gozd-600 bg-gozd-600 text-white' : 'border-rob bg-white hover:border-pesek-400',
        isDragging && 'z-50 opacity-90 shadow-senca',
      )}
    >
      <GripVertical size={15} className={izbran ? 'text-white/70' : 'text-pesek-400'} />
      {u.ime}
      {u.zelena_vloga && u.zelena_vloga !== 'strelec' && (
        <span className={clsx('text-xs font-medium', izbran ? 'text-white/80' : 'text-sivo')}>
          · {VLOGA_LOVA[u.zelena_vloga as Enums<'vloga_lova'>]}
        </span>
      )}
    </button>
  )
}

function Cilj({
  id,
  aktiven,
  children,
  className,
}: {
  id: string
  aktiven: boolean
  children: ReactNode
  className?: string
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      className={clsx(
        className,
        isOver && 'bg-gozd-50 ring-2 ring-inset ring-gozd-500',
        aktiven && !isOver && 'bg-gozd-50/50',
      )}
    >
      {children}
    </div>
  )
}

function UrejanjeRazporeditve({
  pogonId,
  izbira,
  vrstice,
  imena,
  zaklenjen,
  nalaga,
}: {
  pogonId: string
  izbira: ReactNode
  vrstice: ReturnType<typeof useRazporeditev>['data'] & object
  imena: Map<string, string>
  zaklenjen: boolean
  nalaga: boolean
}) {
  const { lov, pogoni, udelezba } = useLovKontekst()
  const pogon = pogoni.find((p) => p.id === pogonId)!
  const dodeli = useDodeli(lov.id)
  const odstrani = useOdstraniRazporeditev(lov.id)
  const zaklep = useZaklepStojisca(lov.id)
  const nastavljac = useNastavljac(lov.id)
  const zreb = useZreb(lov.id)
  const objavi = useObjaviRazporeditev(lov.id)
  const obvestila = useObvestila()
  const [izbran, nastaviIzbran] = useState<string | null>(null)
  const [potrdiZreb, nastaviPotrdiZreb] = useState(false)
  const [potZa, nastaviPotZa] = useState<string | null>(null)
  const senzorji = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )

  const ljudje = useMemo<UdelezenecZaRazporeditev[]>(
    () =>
      udelezba.map((u) => ({
        id: u.id,
        ime: imeUdelezenca(u),
        zelena_vloga: u.zelena_vloga,
        prisoten: !!u.prisoten_ob,
        odgovor: u.odgovor,
      })),
    [udelezba],
  )
  const stojisca = useMemo(
    () =>
      pogon.stojisca.map((s) => ({
        id: s.id,
        oznaka: s.oznaka,
        polozaj: latLngTocke(s.polozaj),
        zaklenjeno_za: s.zaklenjeno_za,
      })),
    [pogon.stojisca],
  )
  const pogled = pogledPogona(stojisca, vrstice, ljudje)
  const nastavljaci = udelezba.filter((u) => u.dodatne_naloge.includes('nastavljac'))
  const napaka = (e: unknown) => obvestila.napaka(sporociloNapake(e))
  const zaklenjenoUrejanje = zaklenjen || pogon.razporeditev_objavljena

  function postavi(udelezbaId: string, cilj: string) {
    if (zaklenjenoUrejanje)
      return obvestila.info('Razporeditev je objavljena. Za spremembe jo najprej skrij.')
    if (cilj === 'prosti') {
      const v = vrstice.find((r) => r.udelezba_id === udelezbaId)
      if (v) odstrani.mutate(v.id, { onError: napaka })
    } else if (cilj === 'gonja') {
      const u = udelezba.find((x) => x.id === udelezbaId)
      const vloga: Enums<'vloga_lova'> =
        u?.zelena_vloga && u.zelena_vloga !== 'strelec' ? u.zelena_vloga : 'gonjac'
      dodeli.mutate({ pogon: pogonId, udelezba: udelezbaId, stojisce: null, vloga }, { onError: napaka })
    } else if (cilj.startsWith('st:')) {
      dodeli.mutate({ pogon: pogonId, udelezba: udelezbaId, stojisce: cilj.slice(3) }, { onError: napaka })
    }
    nastaviIzbran(null)
  }

  function konecVlecenja(e: DragEndEvent) {
    if (!e.over) return
    postavi(String(e.active.id).replace(/^oseba:/, ''), String(e.over.id))
  }
  const klikCilja = (cilj: string) => izbran && postavi(izbran, cilj)

  const steviloStrelcev = vrstice.filter((r) => r.vloga === 'strelec').length
  const brezPoti = vrstice
    .filter((r) => r.vloga !== 'strelec' && !jeCrta(r.pot))
    .map((r) => imena.get(r.udelezba_id) ?? '')
  const vrsticaPoti = vrstice.find((r) => r.id === potZa)

  return (
    <DndContext sensors={senzorji} onDragEnd={konecVlecenja}>
      <div className="space-y-4">
        <Kartica className="p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              {izbira ?? <div className="font-bold">{pogon.ime || `Pogon ${pogon.zap_st}`}</div>}
            </div>
            {pogon.razporeditev_objavljena ? (
              <Znacka ton="zelena">Objavljeno</Znacka>
            ) : (
              <Znacka>Skrito udeležencem</Znacka>
            )}
          </div>
          {!zaklenjen && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Gumb
                vrsta="zeleni"
                ikona={<Dices size={18} />}
                disabled={pogon.razporeditev_objavljena || !pogon.stojisca.length}
                nalaga={zreb.isPending}
                onClick={() => (steviloStrelcev ? nastaviPotrdiZreb(true) : izvediZreb())}
              >
                Žreb
              </Gumb>
              <Gumb
                vrsta={pogon.razporeditev_objavljena ? 'sekundarni' : 'primarni'}
                ikona={pogon.razporeditev_objavljena ? <EyeOff size={18} /> : <Eye size={18} />}
                nalaga={objavi.isPending}
                onClick={() =>
                  objavi.mutate(
                    { pogoni: [pogon.id], objavljeno: !pogon.razporeditev_objavljena },
                    {
                      onSuccess: () =>
                        obvestila.uspeh(
                          pogon.razporeditev_objavljena
                            ? 'Razporeditev je skrita.'
                            : 'Razporeditev je objavljena udeležencem.',
                        ),
                      onError: napaka,
                    },
                  )
                }
              >
                {pogon.razporeditev_objavljena ? 'Skrij' : 'Objavi'}
              </Gumb>
              {pogoni.length > 1 && !pogoni.every((p) => p.razporeditev_objavljena) && (
                <Gumb
                  vrsta="duh"
                  ikona={<Eye size={18} />}
                  onClick={() =>
                    objavi.mutate(
                      { pogoni: pogoni.map((p) => p.id), objavljeno: true },
                      { onSuccess: () => obvestila.uspeh('Vsi pogoni so objavljeni.'), onError: napaka },
                    )
                  }
                >
                  Objavi vse pogone
                </Gumb>
              )}
            </div>
          )}
          <p className="mt-3 text-[13px] text-sivo">
            {izbran
              ? `Izbran: ${imena.get(izbran)}. Tapni stojišče ali »Gonja«.`
              : 'Povleci osebo na stojišče ali jo tapni in nato tapni stojišče. Žreb upošteva zaklenjena stojišča in prisotne na zboru.'}
          </p>
        </Kartica>

        <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-4">
            <Cilj
              id="prosti"
              aktiven={!!izbran}
              className="rounded-2xl border border-rob/70 bg-white p-3 shadow-kartica sm:p-4"
            >
              <div onClick={() => klikCilja('prosti')} role="presentation">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-bold">Še nerazporejeni</h3>
                  <span className="text-sm tabular-nums text-sivo">{pogled.prosti.length}</span>
                </div>
                {pogled.prosti.length ? (
                  <div className="flex flex-wrap gap-2">
                    {pogled.prosti.map((u) => (
                      <Oseba
                        key={u.id}
                        u={u}
                        izbran={izbran === u.id}
                        ob={() => nastaviIzbran((x) => (x === u.id ? null : u.id))}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-sivo">Vsi so razporejeni.</p>
                )}
              </div>
            </Cilj>
            <Cilj
              id="gonja"
              aktiven={!!izbran}
              className="rounded-2xl border border-rob/70 bg-white p-3 shadow-kartica sm:p-4"
            >
              <div onClick={() => klikCilja('gonja')} role="presentation">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                  <Footprints size={16} className="text-gonjaci" /> Gonja in psi
                </h3>
                {pogled.drugeVloge.length ? (
                  <div className="flex flex-wrap gap-2">
                    {pogled.drugeVloge.map((v) => {
                      const vrstica = vrstice.find((r) => r.id === v.id)
                      const pot = vrstica && jeCrta(vrstica.pot) ? vrstica.pot : null
                      return (
                        <span
                          key={v.id}
                          className="flex h-9 items-center gap-1 rounded-xl bg-gonjaci/10 pl-3 pr-1 text-sm font-semibold text-[#8a3a0c]"
                        >
                          {imena.get(v.udelezba_id)} · {VLOGA_LOVA[v.vloga]}
                          {!zaklenjen && vrstica && (
                            <button
                              type="button"
                              onClick={(e) => (e.stopPropagation(), nastaviPotZa(vrstica.id))}
                              title={pot ? `Pot: ${opisPoti(pot)}` : 'Nariši pot, kod hodi'}
                              className={clsx(
                                'ml-1 flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-bold',
                                pot ? 'bg-white text-gozd-700' : 'bg-gonjaci text-white',
                              )}
                            >
                              <Route size={13} />
                              {pot ? opisPoti(pot).split(' · ')[0] : 'Pot'}
                            </button>
                          )}
                          {!zaklenjenoUrejanje && (
                            <button
                              type="button"
                              aria-label="Odstrani iz gonje"
                              onClick={(e) => (
                                e.stopPropagation(), odstrani.mutate(v.id, { onError: napaka })
                              )}
                              className="grid h-7 w-7 place-items-center rounded-lg hover:bg-black/5"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </span>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-sivo">Povleci sem gonjače in vodnike psov.</p>
                )}
              </div>
            </Cilj>
            {brezPoti.length > 0 && !zaklenjen && (
              <Opozorilo ton="oranzna" naslov="Gonjači brez poti">
                {brezPoti.join(', ')}. Vsak gonjač naj ima vrisano pot, kod hodi: gumb »Pot« ob imenu.
              </Opozorilo>
            )}
            {!!pogled.brezStojisca.length && (
              <Opozorilo ton="oranzna" naslov="Strelci brez stojišča">
                {pogled.brezStojisca.map((v) => imena.get(v.udelezba_id)).join(', ')}. Dodaj stojišča v pogon
                ali jih premakni v gonjo.
              </Opozorilo>
            )}
          </div>

          <Kartica>
            <div className="flex items-center justify-between border-b border-rob/60 px-4 py-3">
              <h3 className="text-sm font-bold">Stojišča</h3>
              <span className="text-sm text-sivo">
                {pogled.prostaStojisca} prostih od {stojisca.length}
              </span>
            </div>
            {nalaga ? null : !stojisca.length ? (
              <p className="p-4 text-sm text-sivo">Pogon nima stojišč.</p>
            ) : (
              <ul className="divide-y divide-rob/60">
                {pogon.stojisca.map((s) => {
                  const v = pogled.zasedenost.get(s.id)
                  const zaklenjeno = !!s.zaklenjeno_za
                  return (
                    <li key={s.id}>
                      <Cilj
                        id={`st:${s.id}`}
                        aktiven={!!izbran}
                        className="flex items-center gap-3 px-3 py-2 sm:px-4"
                      >
                        <button
                          type="button"
                          onClick={() => klikCilja(`st:${s.id}`)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          disabled={!izbran}
                        >
                          <span
                            className={clsx(
                              'grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold',
                              v ? 'bg-besedilo text-white' : 'bg-white text-besedilo ring-2 ring-besedilo',
                            )}
                          >
                            {s.oznaka}
                          </span>
                          <span
                            className={clsx('min-w-0 flex-1 truncate', v ? 'font-semibold' : 'text-sivo')}
                          >
                            {v ? imena.get(v.udelezba_id) : 'prosto'}
                          </span>
                          {v?.iz_zreba && (
                            <Shuffle size={14} className="shrink-0 text-sivo" aria-label="iz žreba" />
                          )}
                        </button>
                        {v && nastavljaci.length > 0 && (
                          <select
                            aria-label="Nastavljač"
                            value={v.nastavljac_id ?? ''}
                            disabled={zaklenjen}
                            onChange={(e) =>
                              nastavljac.mutate(
                                { id: v.id, nastavljac: e.target.value || null },
                                { onError: napaka },
                              )
                            }
                            className="hidden h-9 max-w-[140px] rounded-lg border border-rob bg-white px-2 text-[13px] sm:block"
                          >
                            <option value="">Nastavljač …</option>
                            {nastavljaci.map((n) => (
                              <option key={n.id} value={n.id}>
                                {imeUdelezenca(n)}
                              </option>
                            ))}
                          </select>
                        )}
                        {!zaklenjenoUrejanje && (v || zaklenjeno) && (
                          <button
                            type="button"
                            aria-label={zaklenjeno ? 'Odkleni stojišče' : 'Zakleni stojišče za to osebo'}
                            title={
                              zaklenjeno
                                ? 'Zaklenjeno: žreb ga ne spremeni'
                                : 'Zakleni za to osebo (žreb ga ne spremeni)'
                            }
                            onClick={() =>
                              zaklep.mutate(
                                { stojisce: s.id, udelezba: zaklenjeno ? null : v!.udelezba_id },
                                { onError: napaka },
                              )
                            }
                            className={clsx(
                              'grid h-9 w-9 place-items-center rounded-lg',
                              zaklenjeno ? 'bg-besedilo text-white' : 'text-sivo hover:bg-black/5',
                            )}
                          >
                            {zaklenjeno ? <Lock size={16} /> : <LockOpen size={16} />}
                          </button>
                        )}
                        {v && !zaklenjenoUrejanje && (
                          <button
                            type="button"
                            aria-label="Sprosti stojišče"
                            onClick={() => odstrani.mutate(v.id, { onError: napaka })}
                            className="grid h-9 w-9 place-items-center rounded-lg text-sivo hover:bg-black/5 hover:text-jaz"
                          >
                            <X size={16} />
                          </button>
                        )}
                      </Cilj>
                    </li>
                  )
                })}
              </ul>
            )}
          </Kartica>
        </div>
      </div>
      {vrsticaPoti && (
        <PotGonjacaDialog
          lov={lov.id}
          pogon={pogon}
          vrstica={vrsticaPoti}
          vrstice={vrstice}
          imena={imena}
          zapri={() => nastaviPotZa(null)}
        />
      )}
      <Potrditev
        odprt={potrdiZreb}
        zapri={() => nastaviPotrdiZreb(false)}
        naslov="Ponovim žreb?"
        opis="Strelci brez zaklepa dobijo nova stojišča. Gonjači in zaklenjena stojišča ostanejo."
        oznakaPotrditve="Žrebaj"
        nevarno={false}
        nalaga={zreb.isPending}
        potrdi={() => {
          nastaviPotrdiZreb(false)
          izvediZreb()
        }}
      />
    </DndContext>
  )

  function izvediZreb() {
    zreb.mutate(pogonId, {
      onSuccess: (r) =>
        obvestila.uspeh(
          `Žreb: ${r.dodeljenih} na stojiščih${r.brez_stojisca ? `, ${r.brez_stojisca} brez stojišča` : ''}${r.prostih_stojisc ? `, ${r.prostih_stojisc} prostih stojišč` : ''}.`,
        ),
      onError: napaka,
    })
  }
}
