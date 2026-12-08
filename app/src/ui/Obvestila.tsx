import { clsx } from 'clsx'
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

type Vrsta = 'uspeh' | 'napaka' | 'info'
type Obvestilo = { id: number; vrsta: Vrsta; besedilo: string }
type Api = { uspeh: (b: string) => void; napaka: (b: string) => void; info: (b: string) => void }

const Kontekst = createContext<Api | null>(null)

export function ObvestilaPonudnik({ children }: { children: ReactNode }) {
  const [seznam, nastavi] = useState<Obvestilo[]>([])
  const stevec = useRef(0)

  const odstrani = useCallback((id: number) => nastavi((s) => s.filter((o) => o.id !== id)), [])
  const dodaj = useCallback(
    (vrsta: Vrsta, besedilo: string) => {
      const id = ++stevec.current
      nastavi((s) => [...s.slice(-2), { id, vrsta, besedilo }])
      window.setTimeout(() => odstrani(id), vrsta === 'napaka' ? 6000 : 3500)
    },
    [odstrani],
  )
  const api = useMemo<Api>(
    () => ({
      uspeh: (b) => dodaj('uspeh', b),
      napaka: (b) => dodaj('napaka', b),
      info: (b) => dodaj('info', b),
    }),
    [dodaj],
  )

  return (
    <Kontekst.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[3000] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6"
      >
        {seznam.map((o) => (
          <div
            key={o.id}
            role={o.vrsta === 'napaka' ? 'alert' : 'status'}
            className={clsx(
              'pointer-events-auto flex w-full max-w-sm animate-vstop items-start gap-3 rounded-xl px-4 py-3 text-sm text-white shadow-senca',
              o.vrsta === 'napaka' ? 'bg-[#8f1f1b]' : 'bg-besedilo',
            )}
          >
            {o.vrsta === 'uspeh' && <CheckCircle2 size={18} className="mt-px shrink-0 text-gozd-300" />}
            {o.vrsta === 'napaka' && <TriangleAlert size={18} className="mt-px shrink-0" />}
            {o.vrsta === 'info' && <Info size={18} className="mt-px shrink-0 text-pesek-300" />}
            <span className="flex-1 font-medium">{o.besedilo}</span>
            <button
              type="button"
              aria-label="Zapri obvestilo"
              onClick={() => odstrani(o.id)}
              className="-mr-1 rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </Kontekst.Provider>
  )
}

export function useObvestila(): Api {
  const api = useContext(Kontekst)
  if (!api) throw new Error('useObvestila zunaj ObvestilaPonudnik')
  return api
}
