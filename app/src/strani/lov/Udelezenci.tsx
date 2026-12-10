import { Phone, Settings2, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { NALOGA_LOVA, ODGOVOR, oblikujCas, telefonPovezava, VLOGA_LOVA } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { sporociloNapake } from '@/lib/napake'
import { useClani } from '@/podatki/ld'
import { imeUdelezenca, useOdstraniUdelezbo, usePovabi, useUrediUdelezbo, type Udelezba } from '@/podatki/lov'
import { Avatar } from '@/ui/Avatar'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { Kartica, PraznoStanje, Znacka } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Izbira } from '@/ui/Polja'
import { useLovKontekst } from './Lov'

const SKUPINE: Enums<'odgovor_vabila'>[] = ['pridem', 'morda', 'vabljen', 'ne_pridem']
const NASLOV_SKUPINE: Record<Enums<'odgovor_vabila'>, string> = {
  pridem: 'Pridejo',
  morda: 'Morda',
  vabljen: 'Brez odgovora',
  ne_pridem: 'Ne pridejo',
}

export default function Udelezenci() {
  const { lov, udelezba, jeVodstvoLova, zaklenjen } = useLovKontekst()
  const [povabi, nastaviPovabi] = useState(false)
  const [urejam, nastaviUrejam] = useState<Udelezba | null>(null)
  const imena = useMemo(() => new Map(udelezba.map((u) => [u.profil_id, imeUdelezenca(u)])), [udelezba])
  const uredi = useUrediUdelezbo(lov.id)
  const obvestila = useObvestila()

  return (
    <>
      {jeVodstvoLova && !zaklenjen && (
        <div className="mb-4 flex justify-end">
          <Gumb ikona={<UserPlus size={18} />} onClick={() => nastaviPovabi(true)}>
            Povabi člane
          </Gumb>
        </div>
      )}
      {!udelezba.length ? (
        <Kartica>
          <PraznoStanje
            ikona={<Users size={26} />}
            naslov="Ni povabljenih"
            opis="Povabi člane LD; gostje se pridružijo s povezavo."
          />
        </Kartica>
      ) : (
        <div className="space-y-5">
          {SKUPINE.map((s) => {
            const seznam = udelezba.filter((u) => u.odgovor === s)
            if (!seznam.length) return null
            return (
              <Kartica key={s}>
                <div className="flex items-center justify-between border-b border-rob/60 px-4 py-3 sm:px-5">
                  <h2 className="text-[15px] font-bold">{NASLOV_SKUPINE[s]}</h2>
                  <span className="text-sm font-semibold tabular-nums text-sivo">{seznam.length}</span>
                </div>
                <ul className="divide-y divide-rob/60">
                  {seznam.map((u) => {
                    const ime = imeUdelezenca(u)
                    const tel = u.profil?.telefon ?? u.gost_telefon
                    return (
                      <li key={u.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                        <Avatar ime={ime} velikost={38} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="truncate font-semibold">{ime}</span>
                            {u.profil_id === lov.vodja_id && <Znacka ton="temna">Vodja</Znacka>}
                            {u.je_gost && (
                              <Znacka ton="vijolicna">
                                Gost
                                {u.gostitelj_id && imena.get(u.gostitelj_id)
                                  ? ` · ${imena.get(u.gostitelj_id)}`
                                  : ''}
                              </Znacka>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-x-2 text-[13px] text-sivo">
                            {u.zelena_vloga && <span>{VLOGA_LOVA[u.zelena_vloga]}</span>}
                            {!u.vloga_potrjena && (
                              <span className="font-semibold text-[#b4470b]">· čaka potrditev vodje</span>
                            )}
                            {u.psi.length > 0 && (
                              <span>· psi: {u.psi.map((p) => p.pes?.ime ?? p.ime_psa).join(', ')}</span>
                            )}
                            {u.dodatne_naloge.map((n) => (
                              <span key={n}>· {NALOGA_LOVA[n]}</span>
                            ))}
                            {u.prisoten_ob && (
                              <span className="font-semibold text-gozd-700">
                                · prisoten {oblikujCas(u.prisoten_ob)}
                              </span>
                            )}
                            {s !== 'pridem' && s !== 'vabljen' && <span>· {ODGOVOR[s]}</span>}
                          </div>
                        </div>
                        {tel && (
                          <a
                            href={telefonPovezava(tel)}
                            aria-label={`Pokliči ${ime}`}
                            className="grid h-10 w-10 place-items-center rounded-xl text-gozd-700 hover:bg-gozd-50"
                          >
                            <Phone size={18} />
                          </a>
                        )}
                        {jeVodstvoLova && !zaklenjen && !u.vloga_potrjena && (
                          <Gumb
                            vrsta="sekundarni"
                            nalaga={uredi.isPending && uredi.variables?.id === u.id}
                            onClick={() =>
                              uredi.mutate(
                                { id: u.id, vloga_potrjena: true },
                                {
                                  onSuccess: () =>
                                    obvestila.uspeh(
                                      `${ime} gre v žreb kot ${VLOGA_LOVA[u.zelena_vloga ?? 'strelec'].toLowerCase()}.`,
                                    ),
                                  onError: (e) => obvestila.napaka(sporociloNapake(e)),
                                },
                              )
                            }
                          >
                            Potrdi
                          </Gumb>
                        )}
                        {jeVodstvoLova && !zaklenjen && (
                          <button
                            type="button"
                            aria-label={`Uredi ${ime}`}
                            onClick={() => nastaviUrejam(u)}
                            className="grid h-10 w-10 place-items-center rounded-xl text-sivo hover:bg-black/5"
                          >
                            <Settings2 size={18} />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </Kartica>
            )
          })}
        </div>
      )}
      {povabi && <PovabiClane zapri={() => nastaviPovabi(false)} />}
      {urejam && <UrediUdelezenca u={urejam} zapri={() => nastaviUrejam(null)} />}
    </>
  )
}

function PovabiClane({ zapri }: { zapri: () => void }) {
  const { lov, udelezba } = useLovKontekst()
  const clani = useClani(lov.ld_id)
  const povabi = usePovabi(lov.id)
  const obvestila = useObvestila()
  const ze = new Set(udelezba.map((u) => u.profil_id))
  const moznosti = (clani.data ?? []).filter((c) => !ze.has(c.profil_id))
  const [izbrani, nastaviIzbrane] = useState<string[]>([])

  return (
    <Dialog
      odprt
      zapri={zapri}
      naslov="Povabi člane"
      opis={moznosti.length ? `${moznosti.length} članov še ni povabljenih.` : 'Vsi člani so že povabljeni.'}
      noga={
        <>
          <Gumb
            vrsta="sekundarni"
            onClick={() =>
              nastaviIzbrane(izbrani.length === moznosti.length ? [] : moznosti.map((c) => c.profil_id))
            }
            className="sm:mr-auto"
          >
            {izbrani.length === moznosti.length && moznosti.length ? 'Počisti' : 'Izberi vse'}
          </Gumb>
          <Gumb
            disabled={!izbrani.length}
            nalaga={povabi.isPending}
            onClick={() =>
              povabi.mutate(izbrani, {
                onSuccess: () => {
                  obvestila.uspeh(`Povabljenih: ${izbrani.length}.`)
                  zapri()
                },
                onError: (e) => obvestila.napaka(sporociloNapake(e)),
              })
            }
          >
            Povabi ({izbrani.length})
          </Gumb>
        </>
      }
    >
      <ul className="-mx-2 space-y-0.5">
        {moznosti.map((c) => {
          const ime = `${c.profil.ime} ${c.profil.priimek}`.trim()
          return (
            <li key={c.profil_id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-pesek-50">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[#1d2320]"
                  checked={izbrani.includes(c.profil_id)}
                  onChange={(e) =>
                    nastaviIzbrane((s) =>
                      e.target.checked ? [...s, c.profil_id] : s.filter((x) => x !== c.profil_id),
                    )
                  }
                />
                <Avatar ime={ime} velikost={32} />
                <span className="font-semibold">{ime}</span>
              </label>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}

function UrediUdelezenca({ u, zapri }: { u: Udelezba; zapri: () => void }) {
  const { lov } = useLovKontekst()
  const uredi = useUrediUdelezbo(lov.id)
  const odstrani = useOdstraniUdelezbo(lov.id)
  const obvestila = useObvestila()
  const [vloga, nastaviVlogo] = useState<Enums<'vloga_lova'> | ''>(u.zelena_vloga ?? '')
  const [naloge, nastaviNaloge] = useState<Enums<'naloga_lova'>[]>(u.dodatne_naloge)
  const [odgovor, nastaviOdgovor] = useState(u.odgovor)
  const opravljeno = (s: string) => ({
    onSuccess: () => (obvestila.uspeh(s), zapri()),
    onError: (e: unknown) => obvestila.napaka(sporociloNapake(e)),
  })

  return (
    <Dialog
      odprt
      zapri={zapri}
      naslov={imeUdelezenca(u)}
      noga={
        <>
          {u.profil_id !== lov.vodja_id && (
            <Gumb
              vrsta="nevarni"
              className="sm:mr-auto"
              nalaga={odstrani.isPending}
              onClick={() => odstrani.mutate(u.id, opravljeno('Odstranjen z lova.'))}
            >
              Odstrani z lova
            </Gumb>
          )}
          <Gumb vrsta="sekundarni" onClick={zapri}>
            Prekliči
          </Gumb>
          <Gumb
            nalaga={uredi.isPending}
            onClick={() =>
              uredi.mutate(
                { id: u.id, zelena_vloga: vloga || null, dodatne_naloge: naloge, odgovor },
                opravljeno('Shranjeno.'),
              )
            }
          >
            Shrani
          </Gumb>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Izbira
            oznaka="Vloga"
            value={vloga}
            onChange={(e) => nastaviVlogo(e.target.value as Enums<'vloga_lova'>)}
          >
            <option value="">Ni določena</option>
            {(Object.keys(VLOGA_LOVA) as Enums<'vloga_lova'>[]).map((v) => (
              <option key={v} value={v}>
                {VLOGA_LOVA[v]}
              </option>
            ))}
          </Izbira>
          <Izbira
            oznaka="Odgovor"
            value={odgovor}
            onChange={(e) => nastaviOdgovor(e.target.value as Enums<'odgovor_vabila'>)}
          >
            {(Object.keys(ODGOVOR) as Enums<'odgovor_vabila'>[]).map((v) => (
              <option key={v} value={v}>
                {ODGOVOR[v]}
              </option>
            ))}
          </Izbira>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Naloge na lovu</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(NALOGA_LOVA) as Enums<'naloga_lova'>[]).map((n) => {
              const izbrano = naloge.includes(n)
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={izbrano}
                  onClick={() => nastaviNaloge((s) => (izbrano ? s.filter((x) => x !== n) : [...s, n]))}
                  className={`h-9 rounded-full border px-3.5 text-sm font-semibold ${izbrano ? 'border-besedilo bg-besedilo text-white' : 'border-rob bg-white text-sivo'}`}
                >
                  {NALOGA_LOVA[n]}
                </button>
              )
            })}
          </div>
        </fieldset>
      </div>
    </Dialog>
  )
}
