// Prevod napak iz Supabase (PostgREST, Auth, RPC) v jasna sporočila za uporabnika.

type MogocaNapaka = { message?: string; code?: string; status?: number; name?: string } | null | undefined

const AUTH: Record<string, string> = {
  'Invalid login credentials': 'Napačen e-naslov ali geslo.',
  'Email not confirmed': 'E-naslov še ni potrjen. Preveri pošto.',
  'User already registered': 'Račun s tem e-naslovom že obstaja. Prijavi se.',
  'Anonymous sign-ins are disabled': 'Prijava gostov še ni vklopljena. Obvesti vodjo lova.',
  'Signups not allowed for this instance': 'Registracija trenutno ni mogoča.',
  'Password should be at least 6 characters.': 'Geslo mora imeti vsaj 6 znakov.',
}

/** Vrne slovensko sporočilo za napako. Sporočila iz naših RPC funkcij so že v slovenščini. */
export function sporociloNapake(napaka: unknown, privzeto = 'Nekaj je šlo narobe. Poskusi znova.'): string {
  const n = napaka as MogocaNapaka
  if (!n) return privzeto
  const sporocilo = n.message ?? ''
  if (AUTH[sporocilo]) return AUTH[sporocilo] as string
  if (/rate limit/i.test(sporocilo)) return 'Preveč poskusov. Počakaj nekaj minut.'
  if (/Failed to fetch|NetworkError|Load failed/i.test(sporocilo))
    return 'Ni povezave. Preveri signal in poskusi znova.'
  switch (n.code) {
    // naše RPC funkcije: sporočilo je že namenjeno uporabniku
    case '42501':
      return /row-level security/i.test(sporocilo)
        ? 'Za to nimaš pravic.'
        : sporocilo || 'Za to nimaš pravic.'
    case 'P0002':
    case '22023':
    case '23514':
      return sporocilo || privzeto
    case '23505':
      return 'Tak zapis že obstaja.'
    case '23503':
      return 'Zapis je povezan z drugimi podatki.'
    case 'PGRST116':
      return 'Zapisa ni mogoče najti ali nimaš dostopa.'
  }
  if (/^[A-ZČŠŽ]/.test(sporocilo) && /[čšžČŠŽ]|\b(ni|je|so|lov|ali)\b/.test(sporocilo)) return sporocilo
  return privzeto
}

/** Vrže napako, če je prisotna; drugače vrne podatke. Za uporabo v poizvedbah TanStack Query. */
export function obvezno<T>(odgovor: { data: T | null; error: unknown }): T {
  if (odgovor.error) throw odgovor.error
  return odgovor.data as T
}
