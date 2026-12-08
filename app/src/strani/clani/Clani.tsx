import { clsx } from 'clsx'
import { MoreHorizontal, Phone, Search, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSeja } from '@/auth/Seja'
import { oblikujDatum, polnoIme, telefonPovezava, VLOGA_LD } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { sporociloNapake } from '@/lib/napake'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import {
  povezavaPovabila,
  useClani,
  useOdstraniClana,
  usePovabila,
  usePrekliciPovabilo,
  useUrediVloge,
  type Clan,
} from '@/podatki/ld'
import { Avatar } from '@/ui/Avatar'
import { Dialog } from '@/ui/Dialog'
import { GlavaStrani } from '@/ui/Glava'
import { Gumb } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Opozorilo, PraznoStanje, SkeletSeznama, Znacka } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'
import { NovoPovabilo } from './NovoPovabilo'

const VSE_VLOGE: Enums<'vloga_ld'>[] = ['skrbnik', 'gospodar', 'vodja_lova', 'clan', 'pripravnik']
const OPIS_VLOGE: Record<Enums<'vloga_ld'>, string> = {
  skrbnik: 'Ureja člane, vloge in nastavitve LD.',
  gospodar: 'Ureja lovišče in stalne točke, ustvarja love.',
  vodja_lova: 'Ustvari in vodi skupni lov.',
  clan: 'Vidi lovišče in love, na katere je povabljen.',
  pripravnik: 'Na lovu vedno skupaj z mentorjem.',
}

export default function Clani() {
  const { ld, jeSkrbnik } = useAktivnaLd()
  const { uporabnik } = useSeja()
  const clani = useClani(ld?.id)
  const povabila = usePovabila(ld?.id, jeSkrbnik)
  const [iskanje, nastaviIskanje] = useState('')
  const [povabi, nastaviPovabi] = useState(false)
  const [urejam, nastaviUrejam] = useState<Clan | null>(null)

  const filtrirani = useMemo(() => {
    const q = iskanje.trim().toLocaleLowerCase('sl')
    if (!q) return clani.data ?? []
    return (clani.data ?? []).filter((c) =>
      `${polnoIme(c.profil)} ${c.profil.telefon ?? ''}`.toLocaleLowerCase('sl').includes(q),
    )
  }, [clani.data, iskanje])

  if (!ld) return null
  return (
    <>
      <GlavaStrani
        naslov="Člani"
        podnaslov={clani.data ? `${clani.data.length} članov v ${ld.ime}` : ld.ime}
        dejanja={
          jeSkrbnik && (
            <Gumb ikona={<UserPlus size={18} />} onClick={() => nastaviPovabi(true)}>
              Povabi člana
            </Gumb>
          )
        }
      />

      {jeSkrbnik && !!povabila.data?.length && (
        <Kartica className="mb-5">
          <KarticaGlava naslov="Odprta povabila" opis="Povezave, ki še niso bile uporabljene." />
          <ul className="divide-y divide-rob/60">
            {povabila.data.map((p) => (
              <VrsticaPovabila key={p.id} ld={ld.id} povabilo={p} />
            ))}
          </ul>
        </Kartica>
      )}

      <Kartica>
        <div className="border-b border-rob/60 p-3 sm:p-4">
          <label className="relative block">
            <span className="sr-only">Išči člana</span>
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sivo"
            />
            <input
              type="search"
              value={iskanje}
              onChange={(e) => nastaviIskanje(e.target.value)}
              placeholder="Išči po imenu ali telefonu"
              className="h-11 w-full rounded-xl border border-rob bg-pesek-50 pl-10 pr-3 text-[15px] outline-none focus:border-gozd-500 focus:bg-white focus:ring-2 focus:ring-gozd-500/30"
            />
          </label>
        </div>
        {clani.isLoading ? (
          <SkeletSeznama />
        ) : clani.error ? (
          <div className="p-4">
            <Opozorilo>{sporociloNapake(clani.error)}</Opozorilo>
          </div>
        ) : !filtrirani.length ? (
          <PraznoStanje ikona={<Users size={26} />} naslov="Ni zadetkov" opis="Poskusi z drugim imenom." />
        ) : (
          <ul className="divide-y divide-rob/60">
            {filtrirani.map((c) => {
              const ime = polnoIme(c.profil)
              return (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar ime={ime} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate font-semibold">{ime}</span>
                      {c.profil_id === uporabnik?.id && <span className="text-xs text-sivo">(ti)</span>}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.vloge
                        .filter((v) => v !== 'clan')
                        .map((v) => (
                          <Znacka
                            key={v}
                            ton={
                              v === 'skrbnik' || v === 'gospodar'
                                ? 'zelena'
                                : v === 'pripravnik'
                                  ? 'oranzna'
                                  : 'nevtralna'
                            }
                          >
                            {VLOGA_LD[v]}
                          </Znacka>
                        ))}
                      {c.profil.telefon && (
                        <span className="text-[13px] text-sivo sm:hidden">{c.profil.telefon}</span>
                      )}
                    </div>
                  </div>
                  {c.profil.telefon && (
                    <a
                      href={telefonPovezava(c.profil.telefon)}
                      className="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-gozd-700 hover:bg-gozd-50"
                      aria-label={`Pokliči ${ime}`}
                    >
                      <Phone size={17} />
                      <span className="hidden sm:inline">{c.profil.telefon}</span>
                    </a>
                  )}
                  {jeSkrbnik && (
                    <button
                      type="button"
                      onClick={() => nastaviUrejam(c)}
                      aria-label={`Uredi ${ime}`}
                      className="grid h-10 w-10 place-items-center rounded-xl text-sivo hover:bg-black/5 hover:text-besedilo"
                    >
                      <MoreHorizontal size={20} />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Kartica>

      <Dialog
        odprt={povabi}
        zapri={() => nastaviPovabi(false)}
        naslov="Povabi člana"
        opis="Povezava velja 14 dni in jo lahko uporabi ena oseba."
      >
        <NovoPovabilo ld={ld.id} ldIme={ld.ime} />
      </Dialog>
      {urejam && (
        <UrediClana
          ld={ld.id}
          clan={urejam}
          zapri={() => nastaviUrejam(null)}
          jaz={urejam.profil_id === uporabnik?.id}
        />
      )}
    </>
  )
}

function VrsticaPovabila({
  ld,
  povabilo,
}: {
  ld: string
  povabilo: { id: string; email: string | null; vloge: Enums<'vloga_ld'>[]; potece: string; zeton: string }
}) {
  const preklici = usePrekliciPovabilo(ld)
  const obvestila = useObvestila()
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{povabilo.email || 'Povezava brez e-naslova'}</div>
        <div className="text-[13px] text-sivo">
          {povabilo.vloge.map((v) => VLOGA_LD[v]).join(', ')} · velja do{' '}
          {oblikujDatum(povabilo.potece.slice(0, 10), true)}
        </div>
      </div>
      <Gumb
        velikost="sm"
        vrsta="sekundarni"
        onClick={() =>
          navigator.clipboard
            .writeText(povezavaPovabila(povabilo.zeton))
            .then(() => obvestila.uspeh('Povezava je kopirana.'))
            .catch(() => obvestila.napaka('Kopiranje ni uspelo.'))
        }
      >
        Kopiraj
      </Gumb>
      <Gumb
        velikost="sm"
        vrsta="duh"
        nalaga={preklici.isPending}
        onClick={() => preklici.mutate(povabilo.id)}
      >
        Prekliči
      </Gumb>
    </li>
  )
}

function UrediClana({ ld, clan, zapri, jaz }: { ld: string; clan: Clan; zapri: () => void; jaz: boolean }) {
  const [vloge, nastaviVloge] = useState<Enums<'vloga_ld'>[]>(clan.vloge)
  const [odstrani, nastaviOdstrani] = useState(false)
  const uredi = useUrediVloge(ld)
  const brisi = useOdstraniClana(ld)
  const obvestila = useObvestila()
  const ime = polnoIme(clan.profil)

  function preklopi(v: Enums<'vloga_ld'>) {
    nastaviVloge((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]))
  }

  return (
    <>
      <Dialog
        odprt={!odstrani}
        zapri={zapri}
        naslov={ime}
        opis="Vloge v lovski družini"
        noga={
          <>
            <Gumb vrsta="nevarni" onClick={() => nastaviOdstrani(true)} className="sm:mr-auto">
              {jaz ? 'Izstopi iz LD' : 'Odstrani iz LD'}
            </Gumb>
            <Gumb vrsta="sekundarni" onClick={zapri}>
              Prekliči
            </Gumb>
            <Gumb
              nalaga={uredi.isPending}
              disabled={!vloge.length}
              onClick={() =>
                uredi.mutate(
                  { id: clan.id, vloge },
                  {
                    onSuccess: () => {
                      obvestila.uspeh('Vloge so shranjene.')
                      zapri()
                    },
                  },
                )
              }
            >
              Shrani
            </Gumb>
          </>
        }
      >
        {(uredi.error || brisi.error) && (
          <Opozorilo className="mb-3">{sporociloNapake(uredi.error ?? brisi.error)}</Opozorilo>
        )}
        <fieldset className="space-y-2">
          <legend className="sr-only">Vloge</legend>
          {VSE_VLOGE.map((v) => (
            <label
              key={v}
              className={clsx(
                'flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors',
                vloge.includes(v) ? 'border-gozd-400 bg-gozd-50' : 'border-rob hover:bg-pesek-50',
              )}
            >
              <input
                type="checkbox"
                checked={vloge.includes(v)}
                onChange={() => preklopi(v)}
                className="mt-1 h-4 w-4 accent-[#1d7a3e]"
              />
              <span>
                <span className="block font-semibold">{VLOGA_LD[v]}</span>
                <span className="block text-[13px] text-sivo">{OPIS_VLOGE[v]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </Dialog>
      <Potrditev
        odprt={odstrani}
        zapri={() => nastaviOdstrani(false)}
        naslov={jaz ? 'Izstopiš iz lovske družine?' : `Odstranim ${ime}?`}
        opis="Ne bo več videl lovišča in lovov te družine. Pretekla poročila ostanejo."
        oznakaPotrditve={jaz ? 'Izstopi' : 'Odstrani'}
        nalaga={brisi.isPending}
        potrdi={() =>
          brisi.mutate(clan.id, {
            onSuccess: () => {
              obvestila.uspeh(jaz ? 'Izstopil si iz družine.' : `${ime} je odstranjen.`)
              zapri()
            },
            onError: (e) => {
              nastaviOdstrani(false)
              obvestila.napaka(sporociloNapake(e))
            },
          })
        }
      />
    </>
  )
}
