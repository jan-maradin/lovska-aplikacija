// Skupno aplikaciji in konfiguraciji Service Workerja: brez uvozov.

/**
 * Predpomnilnik ploščic karte in višinskega modela. Imena datotek v demo/karta nimajo hasha,
 * zato ob novi karti povečaj različico: stari predpomnilnik se zbriše, paketi pa zahtevajo nov prenos.
 * Ime uporablja tudi Service Worker (vite.config.ts), zato ta datoteka nima odvisnosti.
 */
export const IME_PREDPOMNILNIKA_KARTE = 'karta-v1'
export const PREDPONA_PREDPOMNILNIKA_KARTE = 'karta'

/**
 * Ali je odgovor res ploščica ali podatek karte. Strežnik za manjkajočo datoteko lahko vrne
 * index.html s statusom 200 (usmerjanje SPA); tak odgovor ne sme v predpomnilnik.
 */
export function jeVeljavnaPloscica(odgovor: Pick<Response, 'ok' | 'headers'>): boolean {
  if (!odgovor.ok) return false
  const vrsta = (odgovor.headers.get('content-type') ?? '').toLowerCase()
  return (
    vrsta.startsWith('image/') ||
    vrsta.startsWith('application/json') ||
    vrsta.startsWith('text/javascript') ||
    vrsta.startsWith('application/javascript') ||
    vrsta.startsWith('text/plain')
  )
}

/**
 * Paket lova, katerega ploščice so v predpomnilniku stare različice (ali iz časa pred različicami),
 * nima več karte: vrne ga z `ploscic: 0`, da aplikacija ponudi nov prenos.
 */
export function uskladiSPredpomnilnikom<T extends { ploscic: number; predpomnilnik?: string }>(paket: T): T {
  return paket.predpomnilnik === IME_PREDPOMNILNIKA_KARTE
    ? paket
    : { ...paket, ploscic: 0, predpomnilnik: IME_PREDPOMNILNIKA_KARTE }
}
