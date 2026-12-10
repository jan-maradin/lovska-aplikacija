import { clsx } from 'clsx'
import { Check, CheckCircle2, Circle, Play, QrCode } from 'lucide-react'
import { useState } from 'react'
import { useSeja } from '@/auth/Seja'
import { oblikujCas, VLOGA_LOVA } from '@/lib/besedila'
import type { Json } from '@/lib/database.types'
import { sporociloNapake } from '@/lib/napake'
import {
  imeUdelezenca,
  povezavaPrisotnosti,
  usePrisotnost,
  useUrediLov,
  useZetoniLova,
  type KontrolniSeznam,
} from '@/podatki/lov'
import { QrKoda } from '@/ui/Deli'
import { Dialog } from '@/ui/Dialog'
import { Vrtavka } from '@/ui/Vrtavka'
import { Gumb } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Znacka } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { useLovKontekst } from './Lov'

const POSTAVKE: { kljuc: keyof KontrolniSeznam; besedilo: string; opis: string; samoPrasic?: boolean }[] = [
  { kljuc: 'nagovor', besedilo: 'Nagovor opravljen', opis: 'Pozdrav, potek lova, varnost, signali.' },
  { kljuc: 'pravila', besedilo: 'Pravila prebrana', opis: 'Kaj se strelja, varni koti, konec pogona.' },
  {
    kljuc: 'prva_pomoc',
    besedilo: 'Prva pomoč določena',
    opis: 'Kdo ima torbico in kje je najbližja cesta.',
  },
  { kljuc: 'odvoz', besedilo: 'Odvoz divjadi določen', opis: 'Kdo in kam.' },
  {
    kljuc: 'razkuzevanje',
    besedilo: 'Razkuževanje urejeno',
    opis: 'Afriška prašičja kuga: obutev, vozila, odvoz.',
    samoPrasic: true,
  },
]

export default function Zbor() {
  const { lov, udelezba, zaklenjen } = useLovKontekst()
  const { profil } = useSeja()
  const prisotnost = usePrisotnost(lov.id)
  const uredi = useUrediLov(lov.id, lov.ld_id)
  const obvestila = useObvestila()
  const [qr, nastaviQr] = useState(false)
  // koda zbora je samo za vodstvo (stran Zbor je v meniju le vodstvu); naloži se ob odprtju QR
  const zetoni = useZetoniLova(lov.id, qr)
  const seznam = (lov.kontrolni_seznam ?? {}) as KontrolniSeznam
  const postavke = POSTAVKE.filter((p) => !p.samoPrasic || lov.divji_prasic)
  const opravljeno = postavke.filter((p) => seznam[p.kljuc]).length
  const kandidati = udelezba.filter((u) => u.odgovor !== 'ne_pridem')
  const prisotni = kandidati.filter((u) => u.prisoten_ob).length
  const napaka = (e: unknown) => obvestila.napaka(sporociloNapake(e))

  function preklopi(k: keyof KontrolniSeznam) {
    const nov: KontrolniSeznam = { ...seznam }
    if (nov[k]) delete nov[k]
    else nov[k] = new Date().toISOString()
    uredi.mutate({ kontrolni_seznam: nov as Json }, { onError: napaka })
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Kartica>
        <KarticaGlava
          naslov="Prisotni na zboru"
          opis="Seznam prisotnih je uradni seznam udeležencev lova."
          dejanje={
            <span className="text-2xl font-extrabold tabular-nums">
              {prisotni}
              <span className="text-base font-semibold text-sivo">/{kandidati.length}</span>
            </span>
          }
        />
        <ul className="divide-y divide-rob/60">
          {kandidati.map((u) => {
            const prisoten = !!u.prisoten_ob
            return (
              <li key={u.id}>
                <button
                  type="button"
                  disabled={zaklenjen || prisotnost.isPending}
                  onClick={() =>
                    prisotnost.mutate({ udelezba: u.id, prisoten: !prisoten }, { onError: napaka })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-pesek-50 sm:px-5"
                >
                  {prisoten ? (
                    <CheckCircle2 size={26} className="shrink-0 text-gozd-600" />
                  ) : (
                    <Circle size={26} className="shrink-0 text-pesek-300" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{imeUdelezenca(u)}</span>
                    <span className="block text-[13px] text-sivo">
                      {u.zelena_vloga ? VLOGA_LOVA[u.zelena_vloga] : 'Vloga ni določena'}
                      {u.je_gost && ' · gost'}
                      {u.odgovor === 'morda' && ' · morda'}
                      {u.odgovor === 'vabljen' && ' · brez odgovora'}
                    </span>
                  </span>
                  {prisoten && (
                    <span className="text-[13px] tabular-nums text-sivo">{oblikujCas(u.prisoten_ob!)}</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </Kartica>

      <div className="space-y-5">
        <Kartica className="p-4 sm:p-5">
          <div className="mb-3 font-bold">Prijava s telefonom</div>
          <p className="mb-4 text-sm text-sivo">
            Udeleženci skenirajo kodo in so samodejno označeni kot prisotni.
          </p>
          <Gumb polna vrsta="sekundarni" ikona={<QrCode size={18} />} onClick={() => nastaviQr(true)}>
            Pokaži QR kodo zbora
          </Gumb>
        </Kartica>

        <Kartica>
          <KarticaGlava
            naslov="Kontrolni seznam vodje"
            opis={`${opravljeno} od ${postavke.length} opravljeno`}
          />
          <ul className="space-y-1 p-2">
            {postavke.map((p) => {
              const kdaj = seznam[p.kljuc]
              return (
                <li key={p.kljuc}>
                  <button
                    type="button"
                    disabled={zaklenjen}
                    onClick={() => preklopi(p.kljuc)}
                    className={clsx(
                      'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                      kdaj ? 'bg-gozd-50' : 'hover:bg-pesek-50',
                    )}
                  >
                    <span
                      className={clsx(
                        'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2',
                        kdaj ? 'border-gozd-600 bg-gozd-600 text-white' : 'border-pesek-400',
                      )}
                    >
                      {kdaj && <Check size={15} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{p.besedilo}</span>
                      <span className="block text-[13px] text-sivo">
                        {kdaj ? `ob ${oblikujCas(kdaj)}` : p.opis}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Kartica>

        {lov.stanje === 'objavljen' && (
          <Gumb
            vrsta="zeleni"
            velikost="lg"
            polna
            ikona={<Play size={18} />}
            nalaga={uredi.isPending}
            onClick={() =>
              uredi.mutate(
                { stanje: 'v_teku' },
                {
                  onSuccess: () =>
                    obvestila.uspeh(`Lov se je začel. Dober pogled, ${profil?.ime ?? 'vodja'}!`),
                  onError: napaka,
                },
              )
            }
          >
            Začni lov
          </Gumb>
        )}
        {lov.stanje === 'v_teku' && <Znacka ton="oranzna">Lov je v teku</Znacka>}
      </div>

      <Dialog
        odprt={qr}
        zapri={() => nastaviQr(false)}
        naslov="Prijava na zboru"
        opis="Skeniraj s kamero telefona."
        sirina="sm"
      >
        <div className="flex justify-center pb-2">
          {zetoni.data ? (
            <QrKoda
              vsebina={povezavaPrisotnosti(zetoni.data.zeton_zbor)}
              velikost={280}
              oznaka="QR koda zbora"
            />
          ) : zetoni.isError ? (
            <p className="text-sm text-sivo">{sporociloNapake(zetoni.error)}</p>
          ) : (
            <Vrtavka />
          )}
        </div>
      </Dialog>
    </div>
  )
}
