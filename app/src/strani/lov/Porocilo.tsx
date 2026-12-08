import { FileSpreadsheet, Lock, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NALOGA_LOVA, oblikujCas, oblikujDatum, oblikujUro, SPOL, VLOGA_LOVA } from '@/lib/besedila'
import { prenesiDatoteko, varnoIme, vCsv } from '@/lib/izvoz'
import { sporociloNapake } from '@/lib/napake'
import { imeUdelezenca } from '@/podatki/lov'
import { useDogodki, usePorocilo, usePotrdiPorocilo, useShraniOpombe } from '@/podatki/porocilo'
import { Gumb } from '@/ui/Gumb'
import { Kartica, Opozorilo, Znacka } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'
import { Besedilo } from '@/ui/Polja'
import { useLovKontekst } from './Lov'

/** Poročilo vodje: prisotni z vlogami, psi, odstrel, opombe; izvoz CSV in tisk/PDF; potrditev zaklene lov. */
export default function Porocilo() {
  const { lov, udelezba, pogoni, jeVodstvoLova } = useLovKontekst()
  const dogodki = useDogodki(lov.id)
  const porocilo = usePorocilo(lov.id)
  const shraniOpombe = useShraniOpombe(lov.id)
  const potrdi = usePotrdiPorocilo(lov.id)
  const obvestila = useObvestila()
  const [opombe, nastaviOpombe] = useState('')
  const [potrjujem, nastaviPotrjujem] = useState(false)
  useEffect(() => nastaviOpombe(porocilo.data?.opombe ?? ''), [porocilo.data?.opombe])

  const potrjeno = !!porocilo.data?.potrjeno_ob
  const prisotni = udelezba.filter((u) => u.prisoten_ob)
  const seznam = prisotni.length ? prisotni : udelezba.filter((u) => u.odgovor === 'pridem')
  const odstreli = (dogodki.data ?? []).filter((d) => d.tip === 'odstrel')
  const imena = new Map(udelezba.map((u) => [u.id, imeUdelezenca(u)]))
  const imePogona = (id: string | null) => {
    const p = pogoni.find((x) => x.id === id)
    return p ? p.ime || `Pogon ${p.zap_st}` : ''
  }
  const vodja = udelezba.find((u) => u.profil_id === lov.vodja_id)

  function izvozi() {
    const vrstice: unknown[][] = [
      ['Lovska družina', lov.lovska_druzina.ime],
      ['Lov', lov.naziv],
      ['Datum', lov.datum],
      ['Lovišče', lov.lovisce.ime],
      ['Vodja', vodja ? imeUdelezenca(vodja) : ''],
      [],
      ['UDELEŽENCI'],
      ['Ime', 'Vloga', 'Naloge', 'Psi', 'Gost (gostitelj)', 'Telefon', 'Prisoten ob'],
      ...seznam.map((u) => [
        imeUdelezenca(u),
        u.zelena_vloga ? VLOGA_LOVA[u.zelena_vloga] : '',
        u.dodatne_naloge.map((n) => NALOGA_LOVA[n]).join(', '),
        u.psi.map((p) => p.pes?.ime ?? p.ime_psa).join(', '),
        u.je_gost
          ? u.gostitelj_id
            ? (imena.get(udelezba.find((x) => x.profil_id === u.gostitelj_id)?.id ?? '') ?? 'da')
            : 'da'
          : '',
        u.profil?.telefon ?? u.gost_telefon ?? '',
        u.prisoten_ob ? oblikujCas(u.prisoten_ob) : '',
      ]),
      [],
      ['ODSTREL'],
      [
        'Vrsta',
        'Spol',
        'Starost',
        'Strelec',
        'Pogon',
        'Čas',
        'Zemljepisna širina',
        'Zemljepisna dolžina',
        'Opomba',
      ],
      ...odstreli.map((d) => [
        d.vrsta,
        d.spol ? SPOL[d.spol] : '',
        d.starostni_razred ?? '',
        d.udelezba_id ? imena.get(d.udelezba_id) : '',
        imePogona(d.pogon_id),
        oblikujCas(d.cas),
        d.polozaj?.coordinates[1] ?? '',
        d.polozaj?.coordinates[0] ?? '',
        d.opomba ?? '',
      ]),
      [],
      ['Opombe', opombe],
    ]
    prenesiDatoteko(`porocilo-${varnoIme(lov.naziv)}-${lov.datum}.csv`, vCsv(vrstice))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Gumb vrsta="sekundarni" ikona={<FileSpreadsheet size={18} />} onClick={izvozi}>
          Preglednica (CSV)
        </Gumb>
        <Gumb vrsta="sekundarni" ikona={<Printer size={18} />} onClick={() => window.print()}>
          Natisni ali PDF
        </Gumb>
        {jeVodstvoLova && !potrjeno && (
          <Gumb
            vrsta="zeleni"
            ikona={<Lock size={18} />}
            onClick={() => nastaviPotrjujem(true)}
            className="sm:ml-auto"
          >
            Potrdi poročilo
          </Gumb>
        )}
      </div>
      {potrjeno && (
        <Opozorilo ton="zelena" naslov="Poročilo je potrjeno">
          {new Date(porocilo.data!.potrjeno_ob!).toLocaleString('sl-SI', {
            dateStyle: 'long',
            timeStyle: 'short',
          })}
          . Lov je zaključen in podatkov ni več mogoče spreminjati.
        </Opozorilo>
      )}

      <Kartica className="print:border-0 print:shadow-none">
        <div className="border-b border-rob/60 p-4 sm:p-5">
          <div className="text-[13px] font-semibold uppercase tracking-wide text-sivo">
            {lov.lovska_druzina.ime} · poročilo o skupnem lovu
          </div>
          <h2 className="mt-1 text-xl font-extrabold">{lov.naziv}</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div>
              <dt className="inline text-sivo">Datum: </dt>
              <dd className="inline font-semibold">{oblikujDatum(lov.datum)}</dd>
            </div>
            <div>
              <dt className="inline text-sivo">Zbor: </dt>
              <dd className="inline font-semibold">{lov.zbor_cas ? oblikujUro(lov.zbor_cas) : '–'}</dd>
            </div>
            <div>
              <dt className="inline text-sivo">Lovišče: </dt>
              <dd className="inline font-semibold">{lov.lovisce.ime}</dd>
            </div>
            <div>
              <dt className="inline text-sivo">Vodja lova: </dt>
              <dd className="inline font-semibold">{vodja ? imeUdelezenca(vodja) : '–'}</dd>
            </div>
          </dl>
        </div>

        <section className="border-b border-rob/60">
          <h3 className="px-4 pb-2 pt-4 text-sm font-bold sm:px-5">
            Udeleženci ({seznam.length})
            {!prisotni.length && (
              <span className="font-normal text-sivo">
                {' '}
                · prisotnost ni bila beležena, prikazani so prijavljeni
              </span>
            )}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-[12px] uppercase tracking-wide text-sivo">
                <tr>
                  <th className="px-4 py-2 font-semibold sm:px-5">Ime</th>
                  <th className="px-2 py-2 font-semibold">Vloga</th>
                  <th className="px-2 py-2 font-semibold">Psi</th>
                  <th className="px-2 py-2 font-semibold">Opomba</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rob/50">
                {seznam.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2 font-semibold sm:px-5">{imeUdelezenca(u)}</td>
                    <td className="px-2 py-2">
                      {u.zelena_vloga ? VLOGA_LOVA[u.zelena_vloga] : '–'}
                      {u.dodatne_naloge.length > 0 && (
                        <span className="text-sivo">
                          {' '}
                          · {u.dodatne_naloge.map((n) => NALOGA_LOVA[n]).join(', ')}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {u.psi.map((p) => p.pes?.ime ?? p.ime_psa).join(', ') || '–'}
                    </td>
                    <td className="px-2 py-2">{u.je_gost && <Znacka ton="vijolicna">Gost</Znacka>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border-b border-rob/60">
          <h3 className="px-4 pb-2 pt-4 text-sm font-bold sm:px-5">Odstrel ({odstreli.length})</h3>
          {odstreli.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-[12px] uppercase tracking-wide text-sivo">
                  <tr>
                    <th className="px-4 py-2 font-semibold sm:px-5">Vrsta</th>
                    <th className="px-2 py-2 font-semibold">Spol, starost</th>
                    <th className="px-2 py-2 font-semibold">Strelec</th>
                    <th className="px-2 py-2 font-semibold">Pogon</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rob/50">
                  {odstreli.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-2 font-semibold first-letter:uppercase sm:px-5">{d.vrsta}</td>
                      <td className="px-2 py-2">
                        {[d.spol && SPOL[d.spol], d.starostni_razred].filter(Boolean).join(', ') || '–'}
                      </td>
                      <td className="px-2 py-2">{d.udelezba_id ? imena.get(d.udelezba_id) : '–'}</td>
                      <td className="px-2 py-2">{imePogona(d.pogon_id) || '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 pb-4 text-sm text-sivo sm:px-5">Brez odstrela.</p>
          )}
        </section>

        <section className="p-4 sm:p-5">
          {jeVodstvoLova && !potrjeno ? (
            <Besedilo
              oznaka="Opombe vodje"
              rows={4}
              value={opombe}
              onChange={(e) => nastaviOpombe(e.target.value)}
              onBlur={() =>
                opombe !== (porocilo.data?.opombe ?? '') &&
                shraniOpombe.mutate(opombe, { onError: (e) => obvestila.napaka(sporociloNapake(e)) })
              }
              namig="Shrani se samodejno."
              className="print:hidden"
            />
          ) : null}
          <div className={jeVodstvoLova && !potrjeno ? 'hidden print:block' : undefined}>
            <h3 className="mb-1 text-sm font-bold">Opombe</h3>
            <p className="whitespace-pre-line text-sm">{opombe || 'Brez opomb.'}</p>
          </div>
        </section>
      </Kartica>

      <Potrditev
        odprt={potrjujem}
        zapri={() => nastaviPotrjujem(false)}
        naslov="Potrdim poročilo?"
        opis={`Lov se zaključi in zaklene: prisotnosti, razporeditve in odstrela ni več mogoče spreminjati. Prisotnih: ${seznam.length}, odstrel: ${odstreli.length}.`}
        oznakaPotrditve="Potrdi in zakleni"
        nevarno={false}
        nalaga={potrdi.isPending}
        potrdi={() =>
          potrdi.mutate(opombe || undefined, {
            onSuccess: () => {
              obvestila.uspeh('Poročilo je potrjeno, lov je zaključen.')
              nastaviPotrjujem(false)
            },
            onError: (e) => obvestila.napaka(sporociloNapake(e)),
          })
        }
      />
    </div>
  )
}
