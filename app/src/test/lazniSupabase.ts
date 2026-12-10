// Posnemani odjemalec Supabase za dimne teste strani (brez omrežja).
// Vsaka poizvedba vrne podatke iz `PODATKI[tabela]`; .single()/.maybeSingle() vrneta prvi zapis.

type Zapis = Record<string, unknown>
export const PODATKI: Record<string, Zapis[]> = {}
export const RPC: Record<string, unknown> = {}
export const UID = '00000000-0000-4000-a000-000000000001'

function graditelj(tabela: string) {
  let enojno = false
  const pogoji: ((z: Zapis) => boolean)[] = []
  const g: Record<string, unknown> = {}
  const verizno = [
    'select',
    'neq',
    'gt',
    'lt',
    'gte',
    'lte',
    'or',
    'order',
    'limit',
    'insert',
    'update',
    'upsert',
    'delete',
    'match',
  ]
  for (const m of verizno) g[m] = () => g
  // filtri se upoštevajo le za stolpce, ki jih testni zapis ima (drugače bi testni podatki morali biti popolni)
  g.eq = (k: string, v: unknown) => (pogoji.push((z) => !(k in z) || z[k] === v), g)
  g.in = (k: string, v: unknown[]) => (pogoji.push((z) => !(k in z) || v.includes(z[k])), g)
  g.is = (k: string, v: unknown) => (pogoji.push((z) => !(k in z) || z[k] === v), g)
  g.single = () => ((enojno = true), g)
  g.maybeSingle = () => ((enojno = true), g)
  g.then = (res: (v: unknown) => unknown) => {
    const vrstice = (PODATKI[tabela] ?? []).filter((z) => pogoji.every((p) => p(z)))
    return Promise.resolve(res({ data: enojno ? (vrstice[0] ?? null) : vrstice, error: null }))
  }
  return g
}

const seja = { access_token: 'x', user: { id: UID, email: 'vodja@lov.test', is_anonymous: false } }

/** Test lahko simulira teren brez signala: seja `null` (žeton potekel), shranjen uporabnik ostane. */
export const STANJE_SEJE: { seja: typeof seja | null; shranjen: string | null } = { seja, shranjen: UID }
export const KLJUC_SEJE = 'sb-test-auth-token'
export const shranjenUporabnik = () => STANJE_SEJE.shranjen

export const supabase = {
  from: (t: string) => graditelj(t),
  rpc: (ime: string) => Promise.resolve({ data: RPC[ime] ?? null, error: null }),
  auth: {
    getSession: () => Promise.resolve({ data: { session: STANJE_SEJE.seja } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
    signOut: () => Promise.resolve({ error: null }),
  },
  storage: {
    from: () => ({ createSignedUrl: () => Promise.resolve({ data: { signedUrl: '' }, error: null }) }),
  },
}
