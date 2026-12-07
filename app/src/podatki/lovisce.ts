// Lovišče, revirji in stalne točke.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Tables, TablesInsert, TablesUpdate } from '@/lib/database.types'
import type { Tocka, VecPoligonov } from '@/lib/geo'
import { obvezno } from '@/lib/napake'
import { supabase } from '@/lib/supabase'

export type Lovisce = Omit<Tables<'lovisce'>, 'meja'> & { meja: VecPoligonov | null }
export type Revir = Omit<Tables<'revir'>, 'obmocje'> & { obmocje: VecPoligonov | null }
export type StalnaTocka = Omit<Tables<'stalna_tocka'>, 'polozaj'> & { polozaj: Tocka }

export const kljuciLovisca = {
  lovisca: (ld: string) => ['lovisca', ld] as const,
  tocke: (lovisce: string) => ['tocke', lovisce] as const,
  revirji: (lovisce: string) => ['revirji', lovisce] as const,
}

export function useLovisca(ld: string | undefined) {
  return useQuery({
    queryKey: kljuciLovisca.lovisca(ld ?? ''),
    enabled: !!ld,
    queryFn: async () =>
      obvezno(
        await supabase.from('lovisce').select('*').eq('ld_id', ld!).order('ustvarjeno'),
      ) as unknown as Lovisce[],
  })
}

export function useTocke(lovisce: string | undefined) {
  return useQuery({
    queryKey: kljuciLovisca.tocke(lovisce ?? ''),
    enabled: !!lovisce,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('stalna_tocka')
          .select('*')
          .eq('lovisce_id', lovisce!)
          .order('tip')
          .order('stevilka'),
      ) as unknown as StalnaTocka[],
  })
}

export function useRevirji(lovisce: string | undefined) {
  return useQuery({
    queryKey: kljuciLovisca.revirji(lovisce ?? ''),
    enabled: !!lovisce,
    queryFn: async () =>
      obvezno(
        await supabase.from('revir').select('*').eq('lovisce_id', lovisce!).order('ime'),
      ) as unknown as Revir[],
  })
}

export function useNovoLovisce(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (ime: string): Promise<string> => {
      const r = await supabase.from('lovisce').insert({ ld_id: ld, ime }).select('id').single()
      if (r.error || !r.data) throw r.error
      return (r.data as { id: string }).id
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuciLovisca.lovisca(ld) }),
  })
}

export function useUrediLovisce(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...v }: TablesUpdate<'lovisce'> & { id: string }) => {
      const r = await supabase.from('lovisce').update(v).eq('id', id).select('id')
      if (r.error) throw r.error
      if (!r.data?.length) throw { code: '42501', message: '' }
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuciLovisca.lovisca(ld) }),
  })
}

export function useShraniTocko(lovisce: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...v
    }: Partial<TablesInsert<'stalna_tocka'>> & { id?: string }): Promise<string> => {
      if (id) {
        const r = await supabase.from('stalna_tocka').update(v).eq('id', id)
        if (r.error) throw r.error
        return id
      }
      const r = await supabase
        .from('stalna_tocka')
        .insert({ ...(v as TablesInsert<'stalna_tocka'>), lovisce_id: lovisce })
        .select('id')
        .single()
      if (r.error || !r.data) throw r.error
      return (r.data as { id: string }).id
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuciLovisca.tocke(lovisce) }),
  })
}

export function useOdstraniTocko(lovisce: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('stalna_tocka').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuciLovisca.tocke(lovisce) }),
  })
}

export function useShraniRevir(lovisce: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...v }: Partial<TablesInsert<'revir'>> & { id?: string }) => {
      const r = id
        ? await supabase.from('revir').update(v).eq('id', id)
        : await supabase.from('revir').insert({ ...(v as TablesInsert<'revir'>), lovisce_id: lovisce })
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuciLovisca.revirji(lovisce) }),
  })
}

export function useOdstraniRevir(lovisce: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('revir').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuciLovisca.revirji(lovisce) }),
  })
}

/** Podpisana povezava do fotografije v zasebnem bucketu (velja 1 uro). */
export function useFotografija(pot: string | null | undefined) {
  return useQuery({
    queryKey: ['foto', pot],
    enabled: !!pot,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const r = await supabase.storage.from('fotografije').createSignedUrl(pot!, 3600)
      if (r.error) throw r.error
      return r.data.signedUrl
    },
  })
}

export async function naloziFotografijo(ld: string, tocka: string, slika: Blob): Promise<string> {
  const pot = `${ld}/tocke/${tocka}-${Date.now()}.jpg`
  const r = await supabase.storage
    .from('fotografije')
    .upload(pot, slika, { contentType: 'image/jpeg', upsert: false })
  if (r.error) throw r.error
  return pot
}
