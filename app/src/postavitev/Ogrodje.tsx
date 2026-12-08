import { clsx } from 'clsx'
import { CalendarDays, ChevronsUpDown, Dog, House, LogOut, Map, Users, UserRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useSeja } from '@/auth/Seja'
import { polnoIme, VLOGA_LD } from '@/lib/besedila'
import { Avatar } from '@/ui/Avatar'
import { Dialog } from '@/ui/Dialog'
import { useAktivnaLd } from './AktivnaLd'

type Postavka = { do: string; oznaka: string; ikona: ReactNode; konec?: boolean; zahtevaLd?: boolean }

const POSTAVKE: Postavka[] = [
  { do: '/', oznaka: 'Domov', ikona: <House size={20} />, konec: true },
  { do: '/lovi', oznaka: 'Lovi', ikona: <CalendarDays size={20} />, zahtevaLd: true },
  { do: '/lovisce', oznaka: 'Lovišče', ikona: <Map size={20} />, zahtevaLd: true },
  { do: '/clani', oznaka: 'Člani', ikona: <Users size={20} />, zahtevaLd: true },
  { do: '/psi', oznaka: 'Psi', ikona: <Dog size={20} />, zahtevaLd: true },
]

export function Logotip({ svetel = false }: { svetel?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill={svetel ? '#f4f1ea' : '#1d2320'} />
        <path d="M12 46 L26 24 L34 36 L40 28 L52 46 Z" fill="#3d7e51" />
        <circle cx="44" cy="18" r="5" fill={svetel ? '#1d2320' : '#f4f1ea'} />
      </svg>
      <span
        className={clsx('text-[17px] font-extrabold tracking-tight', svetel ? 'text-white' : 'text-besedilo')}
      >
        Skupni lov
      </span>
    </span>
  )
}

function IzbiraLd({ kompaktno = false }: { kompaktno?: boolean }) {
  const { ld, clanstva, izberi, vloge } = useAktivnaLd()
  const [odprto, nastaviOdprto] = useState(false)
  if (!ld) return null
  const vec = clanstva.length > 1
  const vsebina = (
    <>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-bold leading-tight">{ld.ime}</span>
        {!kompaktno && (
          <span className="block truncate text-xs text-sivo">
            {vloge.map((v) => VLOGA_LD[v]).join(' · ')}
          </span>
        )}
      </span>
      {vec && <ChevronsUpDown size={16} className="shrink-0 text-sivo" />}
    </>
  )
  if (!vec)
    return (
      <div className={clsx('flex items-center gap-2', !kompaktno && 'rounded-xl px-3 py-2')}>{vsebina}</div>
    )
  return (
    <>
      <button
        type="button"
        onClick={() => nastaviOdprto(true)}
        className={clsx(
          'flex w-full items-center gap-2 rounded-xl text-left hover:bg-black/5',
          kompaktno ? 'px-1 py-1' : 'px-3 py-2',
        )}
      >
        {vsebina}
      </button>
      <Dialog odprt={odprto} zapri={() => nastaviOdprto(false)} naslov="Lovska družina" sirina="sm">
        <ul className="space-y-1">
          {clanstva.map((c) => (
            <li key={c.ld_id}>
              <button
                type="button"
                onClick={() => {
                  izberi(c.ld_id)
                  nastaviOdprto(false)
                }}
                className={clsx(
                  'flex w-full items-center justify-between rounded-xl px-3 py-3 text-left font-semibold',
                  c.ld_id === ld.id ? 'bg-gozd-50 text-gozd-800' : 'hover:bg-pesek-100',
                )}
              >
                {c.lovska_druzina.ime}
                <span className="text-xs font-medium text-sivo">
                  {c.vloge.map((v) => VLOGA_LD[v]).join(', ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  )
}

export function Ogrodje() {
  const { profil, odjava, jeAnonimen } = useSeja()
  const { ld } = useAktivnaLd()
  const postavke = jeAnonimen
    ? [{ do: '/gost', oznaka: 'Moji lovi', ikona: <CalendarDays size={20} />, konec: true }]
    : POSTAVKE.filter((p) => !p.zahtevaLd || ld)
  const ime = polnoIme(profil)

  return (
    <div className="min-h-dvh lg:pl-64 print:pl-0">
      {/* stranski meni (računalnik) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 print:!hidden flex-col border-r border-rob/70 bg-pesek-50 lg:flex">
        <div className="px-5 pb-4 pt-5">
          <Link to="/" aria-label="Domov">
            <Logotip />
          </Link>
        </div>
        <div className="px-2">
          <IzbiraLd />
        </div>
        <nav className="mt-3 flex-1 space-y-0.5 px-3" aria-label="Glavni meni">
          {postavke.map((p) => (
            <NavLink
              key={p.do}
              to={p.do}
              end={p.konec}
              className={({ isActive }) =>
                clsx(
                  'flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors',
                  isActive ? 'bg-besedilo text-white' : 'text-sivo hover:bg-black/5 hover:text-besedilo',
                )
              }
            >
              {p.ikona}
              {p.oznaka}
            </NavLink>
          ))}
        </nav>
        <div className={clsx('border-t border-rob/70 p-3', jeAnonimen && 'hidden')}>
          <div className="flex items-center gap-2">
            <NavLink
              to="/profil"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 hover:bg-black/5"
            >
              <Avatar ime={ime} velikost={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{ime}</span>
                <span className="block text-xs text-sivo">Moj profil</span>
              </span>
            </NavLink>
            <button
              type="button"
              onClick={odjava}
              aria-label="Odjava"
              title="Odjava"
              className="grid h-10 w-10 place-items-center rounded-xl text-sivo hover:bg-black/5 hover:text-besedilo"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* zgornja vrstica (telefon) */}
      <header className="sticky top-0 z-30 flex h-14 print:hidden items-center gap-3 border-b border-rob/60 bg-ozadje/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
        <Link to="/" aria-label="Domov" className="shrink-0">
          <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="#1d2320" />
            <path d="M12 46 L26 24 L34 36 L40 28 L52 46 Z" fill="#3d7e51" />
            <circle cx="44" cy="18" r="5" fill="#f4f1ea" />
          </svg>
        </Link>
        <div className="min-w-0 flex-1">
          {ld ? (
            <IzbiraLd kompaktno />
          ) : (
            <span className="text-[17px] font-extrabold tracking-tight">Skupni lov</span>
          )}
        </div>
        {!jeAnonimen && (
          <NavLink to="/profil" aria-label="Moj profil">
            <Avatar ime={ime} velikost={34} />
          </NavLink>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>

      {/* spodnja navigacija (telefon) */}
      <nav
        aria-label="Glavni meni"
        className="fixed inset-x-0 bottom-0 z-30 border-t print:hidden border-rob/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex max-w-md">
          {(jeAnonimen
            ? postavke
            : [
                ...postavke.slice(0, 4),
                { do: '/profil', oznaka: 'Profil', ikona: <UserRound size={20} /> } as Postavka,
              ]
          ).map((p) => (
            <NavLink
              key={p.do}
              to={p.do}
              end={p.konec}
              className={({ isActive }) =>
                clsx(
                  'flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold',
                  isActive ? 'text-besedilo' : 'text-pesek-500',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={clsx(
                      'grid h-7 w-12 place-items-center rounded-full transition-colors',
                      isActive && 'bg-besedilo text-white',
                    )}
                  >
                    {p.ikona}
                  </span>
                  {p.oznaka}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
