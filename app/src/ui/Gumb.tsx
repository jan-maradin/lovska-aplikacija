import { clsx } from 'clsx'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Vrtavka } from './Vrtavka'

type Vrsta = 'primarni' | 'zeleni' | 'sekundarni' | 'duh' | 'nevarni'
type Velikost = 'sm' | 'md' | 'lg'

const VRSTE: Record<Vrsta, string> = {
  primarni: 'bg-besedilo text-white hover:bg-black active:bg-black shadow-kartica',
  zeleni: 'bg-gozd-600 text-white hover:bg-gozd-700 active:bg-gozd-800 shadow-kartica',
  sekundarni:
    'bg-white text-besedilo border border-rob hover:bg-pesek-50 hover:border-pesek-400 active:bg-pesek-100',
  duh: 'bg-transparent text-besedilo hover:bg-black/5 active:bg-black/10',
  nevarni: 'bg-white text-jaz border border-jaz/30 hover:bg-jaz hover:text-white hover:border-jaz',
}
const VELIKOSTI: Record<Velikost, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
  lg: 'h-12 px-5 text-base gap-2 rounded-xl',
}

export function razrediGumba(vrsta: Vrsta = 'primarni', velikost: Velikost = 'md', polna = false): string {
  return clsx(
    'inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gozd-500 focus-visible:ring-offset-2 focus-visible:ring-offset-ozadje',
    'disabled:pointer-events-none disabled:opacity-50',
    VRSTE[vrsta],
    VELIKOSTI[velikost],
    polna && 'w-full',
  )
}

type Lastnosti = ButtonHTMLAttributes<HTMLButtonElement> & {
  vrsta?: Vrsta
  velikost?: Velikost
  polna?: boolean
  nalaga?: boolean
  ikona?: ReactNode
}

export const Gumb = forwardRef<HTMLButtonElement, Lastnosti>(function Gumb(
  {
    vrsta = 'primarni',
    velikost = 'md',
    polna,
    nalaga,
    ikona,
    className,
    children,
    disabled,
    type = 'button',
    ...ostalo
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || nalaga}
      aria-busy={nalaga || undefined}
      className={clsx(razrediGumba(vrsta, velikost, polna), className)}
      {...ostalo}
    >
      {nalaga ? <Vrtavka velikost={velikost === 'sm' ? 14 : 16} /> : ikona}
      {children}
    </button>
  )
})

export function GumbPovezava({
  vrsta = 'primarni',
  velikost = 'md',
  polna,
  ikona,
  className,
  children,
  ...ostalo
}: LinkProps & { vrsta?: Vrsta; velikost?: Velikost; polna?: boolean; ikona?: ReactNode }) {
  return (
    <Link className={clsx(razrediGumba(vrsta, velikost, polna), className)} {...ostalo}>
      {ikona}
      {children}
    </Link>
  )
}

export function GumbIkona({
  oznaka,
  className,
  children,
  ...ostalo
}: ButtonHTMLAttributes<HTMLButtonElement> & { oznaka: string }) {
  return (
    <button
      type="button"
      aria-label={oznaka}
      title={oznaka}
      className={clsx(
        'inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl text-besedilo transition-colors hover:bg-black/5 active:bg-black/10',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gozd-500',
        'disabled:opacity-40',
        className,
      )}
      {...ostalo}
    >
      {children}
    </button>
  )
}
