import { clsx } from 'clsx'
import { Eye, EyeOff } from 'lucide-react'
import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

const OSNOVA =
  'block w-full rounded-xl border bg-white px-3.5 text-[15px] text-besedilo placeholder:text-pesek-500 transition-colors ' +
  'focus:outline-none focus:ring-2 focus:ring-gozd-500/40 focus:border-gozd-500 disabled:bg-pesek-100 disabled:text-sivo'

type Okvir = {
  oznaka?: ReactNode
  namig?: ReactNode
  napaka?: string | null
  obvezno?: boolean
  className?: string
  /** Element desno od oznake (npr. povezava »Pozabljeno geslo?«). */
  dodatek?: ReactNode
}

/** Oznaka, namig in napaka okoli vnosnega polja; poveže aria-describedby. */
export function Polje({
  oznaka,
  namig,
  napaka,
  obvezno,
  className,
  dodatek,
  children,
}: Okvir & { children: (id: string, opis: string | undefined) => ReactNode }) {
  const id = useId()
  const opisId = namig || napaka ? `${id}-opis` : undefined
  return (
    <div className={clsx('space-y-1.5', className)}>
      {oznaka && (
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="block text-sm font-semibold text-besedilo">
            {oznaka}
            {obvezno && (
              <span className="ml-0.5 text-jaz" aria-hidden="true">
                *
              </span>
            )}
          </label>
          {dodatek}
        </div>
      )}
      {children(id, opisId)}
      {(napaka || namig) && (
        <p id={opisId} className={clsx('text-[13px]', napaka ? 'font-medium text-jaz' : 'text-sivo')}>
          {napaka || namig}
        </p>
      )}
    </div>
  )
}

export const Vnos = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Okvir>(function Vnos(
  { oznaka, namig, napaka, obvezno, className, dodatek, ...ostalo },
  ref,
) {
  return (
    <Polje
      oznaka={oznaka}
      namig={namig}
      napaka={napaka}
      obvezno={obvezno}
      className={className}
      dodatek={dodatek}
    >
      {(id, opis) => (
        <input
          ref={ref}
          id={id}
          aria-describedby={opis}
          aria-invalid={napaka ? true : undefined}
          required={obvezno}
          className={clsx(OSNOVA, 'h-11', napaka ? 'border-jaz' : 'border-rob')}
          {...ostalo}
        />
      )}
    </Polje>
  )
})

/** Polje za geslo z gumbom »Pokaži geslo«; `type` klicatelja se zavrže. */
export const VnosGesla = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Okvir>(
  function VnosGesla({ oznaka, namig, napaka, obvezno, className, dodatek, type: _type, ...ostalo }, ref) {
    const [vidno, nastaviVidno] = useState(false)
    return (
      <Polje
        oznaka={oznaka}
        namig={namig}
        napaka={napaka}
        obvezno={obvezno}
        className={className}
        dodatek={dodatek}
      >
        {(id, opis) => (
          <div className="relative">
            <input
              ref={ref}
              id={id}
              aria-describedby={opis}
              aria-invalid={napaka ? true : undefined}
              required={obvezno}
              className={clsx(OSNOVA, 'h-11 pr-12', napaka ? 'border-jaz' : 'border-rob')}
              {...ostalo}
              type={vidno ? 'text' : 'password'}
            />
            <button
              type="button"
              aria-label={vidno ? 'Skrij geslo' : 'Pokaži geslo'}
              aria-pressed={vidno}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => nastaviVidno((v) => !v)}
              className={clsx(
                'absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-sivo',
                'hover:text-besedilo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gozd-500',
              )}
            >
              {vidno ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        )}
      </Polje>
    )
  },
)

export const Izbira = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Okvir>(
  function Izbira({ oznaka, namig, napaka, obvezno, className, children, ...ostalo }, ref) {
    return (
      <Polje oznaka={oznaka} namig={namig} napaka={napaka} obvezno={obvezno} className={className}>
        {(id, opis) => (
          <div className="relative">
            <select
              ref={ref}
              id={id}
              aria-describedby={opis}
              required={obvezno}
              className={clsx(OSNOVA, 'h-11 appearance-none pr-10', napaka ? 'border-jaz' : 'border-rob')}
              {...ostalo}
            >
              {children}
            </select>
            <svg
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sivo"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M5.2 7.5a.75.75 0 0 1 1.06.02L10 11.4l3.74-3.88a.75.75 0 1 1 1.08 1.04l-4.28 4.44a.75.75 0 0 1-1.08 0L5.18 8.56a.75.75 0 0 1 .02-1.06Z" />
            </svg>
          </div>
        )}
      </Polje>
    )
  },
)

export const Besedilo = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Okvir>(
  function Besedilo({ oznaka, namig, napaka, obvezno, className, rows = 4, ...ostalo }, ref) {
    return (
      <Polje oznaka={oznaka} namig={namig} napaka={napaka} obvezno={obvezno} className={className}>
        {(id, opis) => (
          <textarea
            ref={ref}
            id={id}
            rows={rows}
            aria-describedby={opis}
            required={obvezno}
            className={clsx(OSNOVA, 'py-2.5 leading-relaxed', napaka ? 'border-jaz' : 'border-rob')}
            {...ostalo}
          />
        )}
      </Polje>
    )
  },
)

export function Stikalo({
  oznaka,
  opis,
  izbrano,
  ob,
  onemogoceno,
}: {
  oznaka: ReactNode
  opis?: ReactNode
  izbrano: boolean
  ob: (v: boolean) => void
  onemogoceno?: boolean
}) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[15px] font-semibold">{oznaka}</span>
        {opis && <span className="block text-[13px] text-sivo">{opis}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={izbrano}
        disabled={onemogoceno}
        onClick={() => ob(!izbrano)}
        className={clsx(
          'relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gozd-500 focus-visible:ring-offset-2',
          izbrano ? 'bg-gozd-600' : 'bg-pesek-300',
          onemogoceno && 'opacity-50',
        )}
      >
        <span
          className={clsx(
            'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
            izbrano ? 'translate-x-6' : 'translate-x-1',
          )}
        />
      </button>
    </div>
  )
}

/** Izbira ene možnosti kot gumbi (npr. pridem / morda / ne pridem). */
export function Segment<T extends string>({
  moznosti,
  vrednost,
  ob,
  oznaka,
  velikost = 'md',
}: {
  moznosti: readonly { vrednost: T; oznaka: ReactNode; ton?: 'zelena' | 'rdeca' | 'nevtralna' }[]
  vrednost: T | null | undefined
  ob: (v: T) => void
  oznaka: string
  velikost?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={oznaka} className="flex rounded-xl bg-pesek-200/70 p-1">
      {moznosti.map((m) => {
        const izbrano = m.vrednost === vrednost
        return (
          <button
            key={m.vrednost}
            type="button"
            role="radio"
            aria-checked={izbrano}
            onClick={() => ob(m.vrednost)}
            className={clsx(
              'flex-1 rounded-lg font-semibold transition-all',
              velikost === 'sm' ? 'h-8 px-2 text-[13px]' : 'h-10 px-3 text-sm',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gozd-500',
              izbrano
                ? m.ton === 'zelena'
                  ? 'bg-gozd-600 text-white shadow-kartica'
                  : m.ton === 'rdeca'
                    ? 'bg-jaz text-white shadow-kartica'
                    : 'bg-white text-besedilo shadow-kartica'
                : 'text-sivo hover:text-besedilo',
            )}
          >
            {m.oznaka}
          </button>
        )
      })}
    </div>
  )
}
