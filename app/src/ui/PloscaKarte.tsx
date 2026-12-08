import { clsx } from 'clsx'
import { ChevronUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'

/**
 * Stran s karto čez cel zaslon in ploščo z vsebino:
 * na računalniku plošča levo ob karti, na telefonu spodnja plošča, ki se razširi (kot v demu).
 */
export function StranSKarto({
  karta,
  plosca,
  glava,
}: {
  karta: ReactNode
  plosca: ReactNode
  glava?: ReactNode
}) {
  const [razsirjeno, nastaviRazsirjeno] = useState(false)
  return (
    <div className="-mx-4 -mt-5 sm:-mx-6 lg:-mx-10 lg:-mt-10">
      <div className="relative h-[calc(100dvh-56px-64px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] lg:h-dvh lg:pl-[380px]">
        <div className="absolute inset-0 lg:left-[380px]">{karta}</div>
        <aside
          className={clsx(
            'absolute inset-x-0 bottom-0 z-[1100] flex flex-col rounded-t-[22px] bg-white shadow-plosca transition-[max-height] duration-300',
            razsirjeno ? 'max-h-[85%]' : 'max-h-[42%]',
            'lg:inset-y-0 lg:left-0 lg:right-auto lg:max-h-none lg:w-[380px] lg:rounded-none lg:border-r lg:border-rob/70 lg:shadow-none',
          )}
        >
          <button
            type="button"
            onClick={() => nastaviRazsirjeno((r) => !r)}
            aria-label={razsirjeno ? 'Skrči ploščo' : 'Razširi ploščo'}
            aria-expanded={razsirjeno}
            className="flex w-full flex-col items-center pt-2 lg:hidden"
          >
            <span className="h-1.5 w-10 rounded-full bg-pesek-300" />
            <ChevronUp
              size={16}
              className={clsx('mt-0.5 text-pesek-400 transition-transform', razsirjeno && 'rotate-180')}
            />
          </button>
          {glava && <div className="shrink-0 border-b border-rob/60 px-4 pb-3 lg:px-5 lg:pt-6">{glava}</div>}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{plosca}</div>
        </aside>
      </div>
    </div>
  )
}
