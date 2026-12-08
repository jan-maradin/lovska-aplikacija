import { clsx } from 'clsx'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { GumbIkona } from './Gumb'

/**
 * Modalno okno. Na telefonu se odpre kot spodnja plošča (kot v demu), na računalniku na sredini.
 * Fokus se ujame v okno, Escape ga zapre, ozadje se ne premika.
 */
export function Dialog({
  odprt,
  zapri,
  naslov,
  opis,
  children,
  noga,
  sirina = 'md',
}: {
  odprt: boolean
  zapri: () => void
  naslov: ReactNode
  opis?: ReactNode
  children: ReactNode
  noga?: ReactNode
  sirina?: 'sm' | 'md' | 'lg'
}) {
  const okno = useRef<HTMLDivElement>(null)
  const prej = useRef<Element | null>(null)

  useEffect(() => {
    if (!odprt) return
    prej.current = document.activeElement
    const telo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const prvi = okno.current?.querySelector<HTMLElement>(
      '[autofocus], input:not([type=hidden]), select, textarea, button:not([data-zapri])',
    )
    ;(prvi ?? okno.current)?.focus()

    function tipka(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        zapri()
      }
      if (e.key !== 'Tab' || !okno.current) return
      const fokusni = okno.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!fokusni.length) return
      const prviEl = fokusni[0]!
      const zadnji = fokusni[fokusni.length - 1]!
      if (e.shiftKey && document.activeElement === prviEl) {
        e.preventDefault()
        zadnji.focus()
      } else if (!e.shiftKey && document.activeElement === zadnji) {
        e.preventDefault()
        prviEl.focus()
      }
    }
    document.addEventListener('keydown', tipka)
    return () => {
      document.removeEventListener('keydown', tipka)
      document.body.style.overflow = telo
      if (prej.current instanceof HTMLElement) prej.current.focus()
    }
  }, [odprt, zapri])

  if (!odprt) return null
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-prelivanje bg-black/40 backdrop-blur-[1px]" onClick={zapri} />
      <div
        ref={okno}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-naslov"
        tabIndex={-1}
        className={clsx(
          'relative flex max-h-[92dvh] w-full flex-col bg-white shadow-plosca outline-none',
          'animate-gor rounded-t-[22px] sm:animate-vstop sm:rounded-2xl',
          { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' }[sirina],
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-pesek-300 sm:hidden" aria-hidden="true" />
        <div className="flex items-start gap-3 px-5 pb-2 pt-3 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id="dialog-naslov" className="text-lg font-bold leading-snug">
              {naslov}
            </h2>
            {opis && <p className="mt-1 text-sm text-sivo">{opis}</p>}
          </div>
          <GumbIkona oznaka="Zapri" onClick={zapri} data-zapri className="-mr-2 -mt-1">
            <X size={20} />
          </GumbIkona>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5 pt-2">{children}</div>
        {noga && (
          <div className="flex flex-col-reverse gap-2 border-t border-rob/60 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            {noga}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
