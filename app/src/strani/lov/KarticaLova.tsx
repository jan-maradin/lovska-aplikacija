import { clsx } from 'clsx'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { datumIzBaze, oblikujUro, relativniDan, STANJE_LOVA, ODGOVOR } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { Znacka } from '@/ui/Kartica'

const TON_STANJA: Record<Enums<'stanje_lova'>, 'nevtralna' | 'zelena' | 'oranzna' | 'temna' | 'rdeca'> = {
  osnutek: 'nevtralna',
  objavljen: 'zelena',
  v_teku: 'oranzna',
  koncan: 'temna',
  odpovedan: 'rdeca',
}
const TON_ODGOVORA: Record<Enums<'odgovor_vabila'>, 'nevtralna' | 'zelena' | 'oranzna' | 'rdeca'> = {
  vabljen: 'oranzna',
  pridem: 'zelena',
  morda: 'nevtralna',
  ne_pridem: 'rdeca',
}

export function ZnackaStanja({ stanje }: { stanje: Enums<'stanje_lova'> }) {
  return <Znacka ton={TON_STANJA[stanje]}>{STANJE_LOVA[stanje]}</Znacka>
}

/** Kartica lova v seznamu: koledarski list z datumom, naziv, čas, moj odgovor, število prijavljenih. */
export function KarticaLova({
  id,
  naziv,
  datum,
  zbor_cas,
  stanje,
  mojOdgovor,
  prijavljenih,
}: {
  id: string
  naziv: string
  datum: string
  zbor_cas: string | null
  stanje: Enums<'stanje_lova'>
  mojOdgovor?: Enums<'odgovor_vabila'> | null
  /** Število prijavljenih; brez vrednosti se ne prikaže (gost ga ne vidi v seznamu). */
  prijavljenih?: number
}) {
  const d = datumIzBaze(datum)
  const pretekel = stanje === 'koncan' || stanje === 'odpovedan'
  return (
    <Link
      to={`/lov/${id}`}
      className={clsx(
        'group flex items-center gap-4 rounded-2xl border border-rob/70 bg-white p-3.5 shadow-kartica transition-colors hover:border-pesek-400 sm:p-4',
        pretekel && 'opacity-75',
      )}
    >
      <div
        className={clsx(
          'w-14 shrink-0 overflow-hidden rounded-xl text-center',
          pretekel ? 'bg-pesek-200' : 'bg-besedilo text-white',
        )}
      >
        <div
          className={clsx(
            'py-0.5 text-[11px] font-bold uppercase',
            pretekel ? 'bg-pesek-300 text-sivo' : 'bg-jaz text-white',
          )}
        >
          {d.toLocaleDateString('sl-SI', { month: 'short' }).replace('.', '')}
        </div>
        <div className="pb-1 pt-0.5 text-2xl font-extrabold leading-tight tabular-nums">{d.getDate()}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px] font-bold">{naziv}</div>
        <div className="mt-0.5 text-[13px] text-sivo">
          {d.toLocaleDateString('sl-SI', { weekday: 'long' })}
          {zbor_cas && ` · zbor ob ${oblikujUro(zbor_cas)}`}
          {!pretekel && ` · ${relativniDan(datum)}`}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <ZnackaStanja stanje={stanje} />
          {mojOdgovor && stanje !== 'osnutek' && (
            <Znacka ton={TON_ODGOVORA[mojOdgovor]}>
              {mojOdgovor === 'vabljen' ? 'Odgovori' : ODGOVOR[mojOdgovor]}
            </Znacka>
          )}
          {prijavljenih !== undefined && (
            <span className="text-[13px] text-sivo">{prijavljenih} prijavljenih</span>
          )}
        </div>
      </div>
      <ChevronRight
        className="shrink-0 text-pesek-400 transition-transform group-hover:translate-x-0.5"
        size={20}
      />
    </Link>
  )
}
