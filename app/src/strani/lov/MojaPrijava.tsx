import { Check, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSeja } from '@/auth/Seja'
import { VLOGA_LOVA } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { sporociloNapake } from '@/lib/napake'
import { usePsi } from '@/podatki/ld'
import { imeUdelezenca, povezavaPrevzema, useDodajGosta, useOdgovori } from '@/podatki/lov'
import { DeliPovezavo } from '@/ui/Deli'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Opozorilo, Znacka } from '@/ui/Kartica'
import { Izbira, Segment, Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'
import { useLovKontekst } from './Lov'

const VLOGE = Object.keys(VLOGA_LOVA) as Enums<'vloga_lova'>[]

/** Kartica »Moja prijava«: pridem / morda / ne pridem, vloga, psi in gostje. */
export function MojaPrijava() {
  const { lov, moja, udelezba } = useLovKontekst()
  const { uporabnik } = useSeja()
  const psi = usePsi(lov.ld_id)
  const odgovori = useOdgovori(lov.id)
  const obvestila = useObvestila()
  const [vloga, nastaviVlogo] = useState<Enums<'vloga_lova'>>(moja?.zelena_vloga ?? 'strelec')
  const [izbraniPsi, nastaviPse] = useState<string[]>([])
  const [gost, nastaviGosta] = useState(false)
  const moji = (psi.data ?? []).filter((p) => p.lastnik_id === uporabnik?.id)
  const mojiGostje = udelezba.filter((u) => u.gostitelj_id === uporabnik?.id)

  useEffect(() => {
    if (moja) {
      nastaviVlogo(moja.zelena_vloga ?? 'strelec')
      nastaviPse(moja.psi.map((p) => p.pes_id).filter((x): x is string => !!x))
    }
  }, [moja])

  if (!moja || moja.je_gost) return null
  const odprto = lov.stanje === 'objavljen' || lov.stanje === 'v_teku'
  const potekel = !!lov.rok_prijave && new Date(lov.rok_prijave) < new Date()

  function poslji(odgovor: Enums<'odgovor_vabila'>, v = vloga, p = izbraniPsi) {
    odgovori.mutate(
      { odgovor, vloga: v, psi: p },
      {
        onSuccess: () =>
          obvestila.uspeh(
            odgovor === 'pridem'
              ? 'Prijavljen si.'
              : odgovor === 'morda'
                ? 'Zabeleženo: morda.'
                : 'Odjavljen si.',
          ),
        onError: (e) => obvestila.napaka(sporociloNapake(e)),
      },
    )
  }

  return (
    <Kartica className={moja.odgovor === 'vabljen' && odprto ? 'ring-2 ring-gonjaci/60' : undefined}>
      <KarticaGlava
        naslov="Moja prijava"
        opis={
          !odprto
            ? lov.stanje === 'osnutek'
              ? 'Lov še ni objavljen.'
              : 'Prijave so zaprte.'
            : potekel
              ? 'Rok za prijavo je potekel.'
              : lov.rok_prijave
                ? `Odgovori do ${new Date(lov.rok_prijave).toLocaleString('sl-SI', { dateStyle: 'medium', timeStyle: 'short' })}.`
                : undefined
        }
      />
      <div className="space-y-4 p-4 sm:p-5">
        {odgovori.error && <Opozorilo>{sporociloNapake(odgovori.error)}</Opozorilo>}
        <Segment
          oznaka="Odgovor"
          vrednost={moja.odgovor === 'vabljen' ? null : moja.odgovor}
          ob={(o) => odprto && !potekel && poslji(o)}
          moznosti={[
            { vrednost: 'pridem', oznaka: 'Pridem', ton: 'zelena' },
            { vrednost: 'morda', oznaka: 'Morda' },
            { vrednost: 'ne_pridem', oznaka: 'Ne pridem', ton: 'rdeca' },
          ]}
        />
        {moja.odgovor !== 'ne_pridem' && moja.odgovor !== 'vabljen' && (
          <>
            <Izbira
              oznaka="Na lovu bom"
              value={vloga}
              disabled={!odprto}
              onChange={(e) => {
                const v = e.target.value as Enums<'vloga_lova'>
                nastaviVlogo(v)
                poslji(moja.odgovor, v)
              }}
            >
              {VLOGE.map((v) => (
                <option key={v} value={v}>
                  {VLOGA_LOVA[v]}
                </option>
              ))}
            </Izbira>
            {!!moji.length && (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Pripeljem psa</legend>
                <div className="flex flex-wrap gap-2">
                  {moji.map((p) => {
                    const izbran = izbraniPsi.includes(p.id)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={izbran}
                        disabled={!odprto}
                        onClick={() => {
                          const nov = izbran ? izbraniPsi.filter((x) => x !== p.id) : [...izbraniPsi, p.id]
                          nastaviPse(nov)
                          poslji(moja.odgovor, vloga, nov)
                        }}
                        className={`flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${
                          izbran ? 'border-gozd-600 bg-gozd-50 text-gozd-800' : 'border-rob bg-white'
                        }`}
                      >
                        {izbran && <Check size={16} />}
                        {p.ime}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            )}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">Moji gostje</span>
                {odprto && (
                  <Gumb
                    velikost="sm"
                    vrsta="sekundarni"
                    ikona={<UserPlus size={16} />}
                    onClick={() => nastaviGosta(true)}
                  >
                    Dodaj gosta
                  </Gumb>
                )}
              </div>
              {mojiGostje.length ? (
                <ul className="space-y-1.5">
                  {mojiGostje.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between rounded-xl bg-pesek-50 px-3 py-2 text-sm"
                    >
                      <span className="font-semibold">{imeUdelezenca(g)}</span>
                      <Znacka ton={g.profil_id ? 'zelena' : 'oranzna'}>
                        {g.profil_id ? 'Povezava odprta' : 'Čaka na povezavo'}
                      </Znacka>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-sivo">
                  Za gosta si odgovoren ti. Dobi povezavo do lova brez računa.
                </p>
              )}
            </div>
          </>
        )}
      </div>
      {gost && <NovGost zapri={() => nastaviGosta(false)} />}
    </Kartica>
  )
}

function NovGost({ zapri }: { zapri: () => void }) {
  const { lov } = useLovKontekst()
  const [v, nastavi] = useState({ ime: '', telefon: '', vloga: 'strelec' as Enums<'vloga_lova'> })
  const dodaj = useDodajGosta(lov.id)
  return (
    <Dialog
      odprt
      zapri={zapri}
      naslov={dodaj.data ? 'Pošlji povezavo gostu' : 'Nov gost'}
      opis={dodaj.data ? 'Gost odpre povezavo na svojem telefonu, račun ni potreben.' : undefined}
    >
      {dodaj.data ? (
        <DeliPovezavo
          povezava={povezavaPrevzema(dodaj.data)}
          naslov={lov.naziv}
          besedilo={`Vabilo na ${lov.naziv} (${lov.lovska_druzina.ime}). Odpri povezavo za podatke o lovu:`}
        />
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            dodaj.mutate({ ime: v.ime.trim(), telefon: v.telefon.trim() || undefined, vloga: v.vloga })
          }}
        >
          {dodaj.error && <Opozorilo>{sporociloNapake(dodaj.error)}</Opozorilo>}
          <Vnos
            oznaka="Ime in priimek"
            value={v.ime}
            onChange={(e) => nastavi({ ...v, ime: e.target.value })}
            obvezno
          />
          <Vnos
            oznaka="Telefon"
            type="tel"
            value={v.telefon}
            onChange={(e) => nastavi({ ...v, telefon: e.target.value })}
          />
          <Izbira
            oznaka="Vloga"
            value={v.vloga}
            onChange={(e) => nastavi({ ...v, vloga: e.target.value as Enums<'vloga_lova'> })}
          >
            {VLOGE.map((x) => (
              <option key={x} value={x}>
                {VLOGA_LOVA[x]}
              </option>
            ))}
          </Izbira>
          <Gumb type="submit" polna nalaga={dodaj.isPending} disabled={v.ime.trim().length < 2}>
            Dodaj gosta
          </Gumb>
        </form>
      )}
    </Dialog>
  )
}
