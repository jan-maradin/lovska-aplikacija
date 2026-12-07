import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logotip } from '@/postavitev/Ogrodje'

/** Postavitev strani za prijavo: levo karta reliefa iz LiDAR (na računalniku), desno obrazec. */
export function PostavitevPrijave({
  naslov,
  podnaslov,
  children,
  noga,
}: {
  naslov: ReactNode
  podnaslov?: ReactNode
  children: ReactNode
  noga?: ReactNode
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-besedilo lg:block">
        <img
          src="/karta/pregled_relief.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-80 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-besedilo via-besedilo/40 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Logotip svetel />
          <div className="max-w-md">
            <p className="text-3xl font-extrabold leading-tight tracking-tight">
              Skupni lov, pripravljen doma. Na stojišču tudi brez signala.
            </p>
            <p className="mt-3 text-[15px] text-white/75">
              Lovišče, pogoni, vabila, žreb in razporeditev na enem mestu. Karta reliefa iz LiDAR podatkov
              GURS.
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-col px-5 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-10">
        <div className="lg:hidden">
          <Link to="/" aria-label="Domov">
            <Logotip />
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{naslov}</h1>
          {podnaslov && <p className="mt-2 text-[15px] text-sivo">{podnaslov}</p>}
          <div className="mt-8">{children}</div>
          {noga && <div className="mt-8 text-center text-sm text-sivo">{noga}</div>}
        </div>
      </div>
    </div>
  )
}
