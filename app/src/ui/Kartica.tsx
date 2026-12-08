import { clsx } from 'clsx'
import type { HTMLAttributes, ReactNode } from 'react'

export function Kartica({ className, ...ostalo }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx('rounded-2xl border border-rob/70 bg-white shadow-kartica', className)}
      {...ostalo}
    />
  )
}

export function KarticaGlava({
  naslov,
  opis,
  dejanje,
  className,
}: {
  naslov: ReactNode
  opis?: ReactNode
  dejanje?: ReactNode
  className?: string
}) {
  return (
    <div
      className={clsx(
        'flex items-start justify-between gap-3 border-b border-rob/60 px-4 py-3.5 sm:px-5',
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[15px] font-bold leading-tight">{naslov}</h2>
        {opis && <p className="mt-0.5 text-[13px] text-sivo">{opis}</p>}
      </div>
      {dejanje && <div className="shrink-0">{dejanje}</div>}
    </div>
  )
}

type Ton = 'nevtralna' | 'zelena' | 'rdeca' | 'modra' | 'oranzna' | 'temna' | 'vijolicna'
const TONI: Record<Ton, string> = {
  nevtralna: 'bg-pesek-200 text-besedilo',
  zelena: 'bg-gozd-100 text-gozd-800',
  rdeca: 'bg-jaz/10 text-jaz',
  modra: 'bg-levo/10 text-levo',
  oranzna: 'bg-gonjaci/15 text-[#b4470b]',
  temna: 'bg-besedilo text-white',
  vijolicna: 'bg-desno/10 text-desno',
}

export function Znacka({
  ton = 'nevtralna',
  className,
  children,
}: {
  ton?: Ton
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={clsx(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold',
        TONI[ton],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function PraznoStanje({
  ikona,
  naslov,
  opis,
  dejanje,
  className,
}: {
  ikona?: ReactNode
  naslov: ReactNode
  opis?: ReactNode
  dejanje?: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('flex flex-col items-center px-6 py-12 text-center', className)}>
      {ikona && (
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-pesek-200/80 text-sivo">
          {ikona}
        </div>
      )}
      <h3 className="text-base font-bold">{naslov}</h3>
      {opis && <p className="mt-1 max-w-sm text-sm text-sivo">{opis}</p>}
      {dejanje && <div className="mt-5">{dejanje}</div>}
    </div>
  )
}

export function Skelet({ className }: { className?: string }) {
  return (
    <div className={clsx('animate-pulse rounded-lg bg-pesek-200/80 motion-reduce:animate-none', className)} />
  )
}

export function SkeletSeznama({ vrstic = 4 }: { vrstic?: number }) {
  return (
    <div className="divide-y divide-rob/60" aria-hidden="true">
      {Array.from({ length: vrstic }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
          <Skelet className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skelet className="h-3.5 w-1/3" />
            <Skelet className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function Opozorilo({
  ton = 'rdeca',
  naslov,
  children,
  className,
}: {
  ton?: 'rdeca' | 'modra' | 'zelena' | 'oranzna'
  naslov?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const barve = {
    rdeca: 'border-jaz/25 bg-jaz/5 text-[#8f1f1b]',
    modra: 'border-levo/25 bg-levo/5 text-[#174f95]',
    zelena: 'border-gozd-300 bg-gozd-50 text-gozd-800',
    oranzna: 'border-gonjaci/30 bg-gonjaci/5 text-[#8a3a0c]',
  }[ton]
  return (
    <div
      role={ton === 'rdeca' ? 'alert' : 'status'}
      className={clsx('rounded-xl border px-4 py-3 text-sm', barve, className)}
    >
      {naslov && <p className="font-semibold">{naslov}</p>}
      {children && <div className={clsx(naslov && 'mt-0.5')}>{children}</div>}
    </div>
  )
}
