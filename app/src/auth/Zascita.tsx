import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { shranjenUporabnik } from '@/lib/supabase'
import { NalaganjeStrani } from '@/ui/Vrtavka'
import { useSeja } from './Seja'

/**
 * Strani samo za prijavljene. Anonimni gostje gredo na svoj pogled lova.
 * `brezSignala`: stran dela tudi, ko je dostopni žeton potekel in ga brez signala ni mogoče
 * osvežiti (shranjena seja ostane v napravi). Samo za teren, ki bere paket iz naprave.
 */
export function SamoPrijavljeni({
  dovoliGoste = false,
  brezSignala = false,
}: {
  dovoliGoste?: boolean
  brezSignala?: boolean
}) {
  const { seja, jeAnonimen, nalaga } = useSeja()
  const lokacija = useLocation()
  if (nalaga) return <NalaganjeStrani />
  if (!seja && brezSignala && shranjenUporabnik()) return <Outlet />
  if (!seja) return <Navigate to="/prijava" replace state={{ naprej: lokacija.pathname + lokacija.search }} />
  if (jeAnonimen && !dovoliGoste) return <Navigate to="/gost" replace />
  return <Outlet />
}

/** Strani za neprijavljene (prijava, registracija): prijavljenega preusmeri naprej. */
export function SamoNeprijavljeni() {
  const { seja, jeAnonimen, nalaga } = useSeja()
  const lokacija = useLocation()
  const naprej = (lokacija.state as { naprej?: string } | null)?.naprej ?? '/'
  if (nalaga) return <NalaganjeStrani />
  if (seja && !jeAnonimen) return <Navigate to={naprej} replace />
  return <Outlet />
}
