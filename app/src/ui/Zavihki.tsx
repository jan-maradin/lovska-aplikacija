import { clsx } from 'clsx'
import { NavLink } from 'react-router-dom'

/** Zavihki kot povezave (vsak zavihek ima svoj URL, deluje nazaj/naprej). */
export function Zavihki({
  zavihki,
}: {
  zavihki: readonly { do: string; oznaka: string; konec?: boolean; stevilo?: number }[]
}) {
  return (
    <nav className="-mx-4 mb-5 overflow-x-auto print:hidden px-4 sm:mx-0 sm:px-0" aria-label="Razdelki">
      <div className="flex min-w-max gap-1 border-b border-rob">
        {zavihki.map((z) => (
          <NavLink
            key={z.do}
            to={z.do}
            end={z.konec}
            className={({ isActive }) =>
              clsx(
                '-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition-colors',
                isActive
                  ? 'border-besedilo text-besedilo'
                  : 'border-transparent text-sivo hover:text-besedilo',
              )
            }
          >
            {z.oznaka}
            {z.stevilo !== undefined && (
              <span className="rounded-full bg-pesek-200 px-1.5 py-px text-[11px] font-bold text-sivo">
                {z.stevilo}
              </span>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
