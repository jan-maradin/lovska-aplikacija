import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { NalaganjeStrani } from '@/ui/Vrtavka'
import { useSeja } from './Seja'

/** Strani samo za prijavljene. Anonimni gostje gredo na svoj pogled lova. */
export function SamoPrijavljeni({ dovoliGoste = false }: { dovoliGoste?: boolean }) {
  const { seja, jeAnonimen, nalaga } = useSeja()
  const lokacija = useLocation()
  if (nalaga) return <NalaganjeStrani />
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
