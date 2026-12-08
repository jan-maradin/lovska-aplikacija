import { clsx } from 'clsx'
import { zacetnice } from '@/lib/besedila'

const BARVE = ['#1d7a3e', '#1f6fd1', '#7b3fc4', '#b4470b', '#0f766e', '#9d174d', '#3f6212', '#1e3a8a']

function barvaZa(niz: string): string {
  let h = 0
  for (let i = 0; i < niz.length; i++) h = (h * 31 + niz.charCodeAt(i)) >>> 0
  return BARVE[h % BARVE.length]!
}

export function Avatar({
  ime,
  velikost = 40,
  className,
}: {
  ime: string
  velikost?: number
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={clsx('inline-grid shrink-0 place-items-center rounded-full font-bold text-white', className)}
      style={{
        width: velikost,
        height: velikost,
        background: barvaZa(ime),
        fontSize: Math.round(velikost * 0.38),
      }}
    >
      {zacetnice(ime)}
    </span>
  )
}
