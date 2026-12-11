import { clsx } from 'clsx'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { usePotegRocaja } from './poteg'

/** Višina spodnje plošče na telefonu: samo povzetek, pol zaslona ali skoraj cel zaslon. */
export type VisinaPlosce = 'skrito' | 'pol' | 'polno'
const VISJE: Record<VisinaPlosce, VisinaPlosce> = { skrito: 'pol', pol: 'polno', polno: 'polno' }
const NIZJE: Record<VisinaPlosce, VisinaPlosce> = { skrito: 'skrito', pol: 'skrito', polno: 'pol' }

/**
 * Stran s karto čez cel zaslon in ploščo z vsebino:
 * na računalniku plošča levo ob karti, na telefonu spodnja plošča s ročajem
 * (tap ali poteg: skrita → pol → polna), da karta ni prekrita, ko je ne rabiš.
 */
export function StranSKarto({
  karta,
  plosca,
  glava,
  povzetek,
}: {
  karta: ReactNode
  plosca: ReactNode
  glava?: ReactNode
  /** Kratek naslov, ki ostane viden, ko je plošča na telefonu skrita. */
  povzetek?: ReactNode
}) {
  const [visina, nastaviVisino] = useState<VisinaPlosce>('pol')
  const rocaj = usePotegRocaja(
    (gor) => nastaviVisino((v) => (gor ? VISJE[v] : NIZJE[v])),
    () => nastaviVisino((v) => (v === 'skrito' ? 'pol' : v === 'pol' ? 'skrito' : 'pol')),
  )
  const skrito = visina === 'skrito'
  return (
    // -mb izniči spodnji odmik <main>, da stran pod karto ne drsi
    <div className="-mx-4 -mb-28 -mt-5 sm:-mx-6 lg:-mx-10 lg:-mb-12 lg:-mt-10">
      <div className="relative h-[calc(100dvh-56px-65px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] lg:h-dvh lg:pl-[380px]">
        <div className="absolute inset-0 lg:left-[380px]">{karta}</div>
        <aside
          className={clsx(
            'absolute inset-x-0 bottom-0 z-[1100] flex flex-col rounded-t-[22px] bg-white shadow-plosca transition-[max-height] duration-300',
            visina === 'polno' ? 'max-h-[85%]' : visina === 'pol' ? 'max-h-[55%]' : 'max-h-[30%]',
            'lg:inset-y-0 lg:left-0 lg:right-auto lg:max-h-none lg:w-[380px] lg:rounded-none lg:border-r lg:border-rob/70 lg:shadow-none',
          )}
        >
          <button
            type="button"
            {...rocaj}
            aria-label={skrito ? 'Pokaži ploščo' : 'Skrij ploščo'}
            aria-expanded={!skrito}
            className="flex h-11 w-full shrink-0 touch-none select-none flex-col items-center justify-center lg:hidden"
          >
            <span className="h-1.5 w-10 rounded-full bg-pesek-300" />
            {skrito ? (
              <ChevronUp size={18} className="mt-0.5 text-pesek-400" aria-hidden="true" />
            ) : (
              <ChevronDown size={18} className="mt-0.5 text-pesek-400" aria-hidden="true" />
            )}
          </button>
          {skrito && povzetek ? <div className="shrink-0 px-4 pb-3 lg:hidden">{povzetek}</div> : null}
          {glava && (
            <div
              className={clsx(
                'shrink-0 border-b border-rob/60 px-4 pb-3 lg:block lg:px-5 lg:pt-6',
                skrito && povzetek && 'hidden',
              )}
            >
              {glava}
            </div>
          )}
          <div
            className={clsx('min-h-0 flex-1 overflow-y-auto overscroll-contain lg:block', skrito && 'hidden')}
          >
            {plosca}
          </div>
        </aside>
      </div>
    </div>
  )
}
