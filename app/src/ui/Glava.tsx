import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Glava strani: naslov, podnaslov, nazaj in dejanja. */
export function GlavaStrani({
  naslov,
  podnaslov,
  nazaj,
  dejanja,
  nadnaslov,
}: {
  naslov: ReactNode
  podnaslov?: ReactNode
  nazaj?: { do: string; oznaka: string }
  dejanja?: ReactNode
  nadnaslov?: ReactNode
}) {
  return (
    <header className="mb-5 sm:mb-6">
      {nazaj && (
        <Link
          to={nazaj.do}
          className="-ml-1 mb-2 inline-flex items-center gap-0.5 rounded-lg px-1 py-0.5 text-sm font-semibold text-sivo hover:text-besedilo"
        >
          <ChevronLeft size={18} />
          {nazaj.oznaka}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {nadnaslov && (
            <div className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-sivo">
              {nadnaslov}
            </div>
          )}
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-[30px]">{naslov}</h1>
          {podnaslov && <p className="mt-1 text-[15px] text-sivo">{podnaslov}</p>}
        </div>
        {dejanja && <div className="flex flex-wrap gap-2">{dejanja}</div>}
      </div>
    </header>
  )
}
