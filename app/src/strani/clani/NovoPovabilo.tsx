import { clsx } from 'clsx'
import { useState, type FormEvent } from 'react'
import { VLOGA_LD } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { sporociloNapake } from '@/lib/napake'
import { povezavaPovabila, useNovoPovabilo } from '@/podatki/ld'
import { DeliPovezavo, QrKoda } from '@/ui/Deli'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo } from '@/ui/Kartica'
import { Vnos } from '@/ui/Polja'

const MOZNE: Enums<'vloga_ld'>[] = ['clan', 'vodja_lova', 'gospodar', 'pripravnik', 'skrbnik']

export function NovoPovabilo({ ld, ldIme }: { ld: string; ldIme: string }) {
  const [email, nastaviEmail] = useState('')
  const [vloge, nastaviVloge] = useState<Enums<'vloga_ld'>[]>(['clan'])
  const novo = useNovoPovabilo(ld)

  function poslji(e: FormEvent) {
    e.preventDefault()
    novo.mutate({ email: email.trim() || null, vloge })
  }

  if (novo.data) {
    const povezava = povezavaPovabila(novo.data.zeton)
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <QrKoda vsebina={povezava} oznaka="QR koda povabila" />
        <p className="text-sm text-sivo">
          Član naj skenira kodo ali odpre povezavo in se prijavi ali registrira.
        </p>
        <div className="w-full text-left">
          <DeliPovezavo
            povezava={povezava}
            naslov={`Povabilo v ${ldIme}`}
            besedilo={`Pridruži se ${ldIme} v aplikaciji Skupni lov:`}
          />
        </div>
        <Gumb vrsta="duh" onClick={() => novo.reset()}>
          Novo povabilo
        </Gumb>
      </div>
    )
  }

  return (
    <form onSubmit={poslji} className="space-y-4">
      {novo.error && <Opozorilo>{sporociloNapake(novo.error)}</Opozorilo>}
      <Vnos
        oznaka="E-naslov (neobvezno)"
        type="email"
        value={email}
        onChange={(e) => nastaviEmail(e.target.value)}
        namig="Samo za tvoj pregled, komu si poslal povezavo."
      />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Vloge</legend>
        <div className="flex flex-wrap gap-2">
          {MOZNE.map((v) => {
            const izbrano = vloge.includes(v)
            return (
              <button
                key={v}
                type="button"
                aria-pressed={izbrano}
                onClick={() => nastaviVloge((s) => (izbrano ? s.filter((x) => x !== v) : [...s, v]))}
                className={clsx(
                  'h-9 rounded-full border px-3.5 text-sm font-semibold transition-colors',
                  izbrano
                    ? 'border-besedilo bg-besedilo text-white'
                    : 'border-rob bg-white text-sivo hover:text-besedilo',
                )}
              >
                {VLOGA_LD[v]}
              </button>
            )
          })}
        </div>
      </fieldset>
      <Gumb type="submit" polna nalaga={novo.isPending} disabled={!vloge.length}>
        Ustvari povezavo
      </Gumb>
    </form>
  )
}
