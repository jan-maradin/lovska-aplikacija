// Odstrel (dogodki), risbe in poročilo lova.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Tables, TablesInsert } from '@/lib/database.types'
import type { Geometrija, Tocka } from '@/lib/geo'
import { obvezno } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { kljuciLova } from './lov'

export type Dogodek = Omit<Tables<'dogodek'>, 'polozaj'> & { polozaj: Tocka | null }
export type Risba = Omit<Tables<'risba'>, 'geom'> & { geom: Geometrija }
export type Porocilo = Tables<'porocilo'>

export const VRSTE_DIVJADI = [
  'divji prašič',
  'srna',
  'jelenjad',
  'gams',
  'muflon',
  'lisica',
  'šakal',
  'jazbec',
  'drugo',
] as const
export const STAROSTNI_RAZREDI = ['mladič', 'lanšček', 'odrasel'] as const

export function useDogodki(lov: string) {
  return useQuery({
    queryKey: ['dogodki', lov],
    queryFn: async () =>
      obvezno(
        await supabase.from('dogodek').select('*').eq('lov_id', lov).order('cas'),
      ) as unknown as Dogodek[],
  })
}

export function useShraniDogodek(lov: string) {
  const o = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...v }: Partial<TablesInsert<'dogodek'>> & { id?: string }) => {
      const r = id
        ? await supabase.from('dogodek').update(v).eq('id', id)
        : await supabase.from('dogodek').insert({ ...(v as TablesInsert<'dogodek'>), lov_id: lov })
      if (r.error) throw r.error
    },
    onSuccess: () => o.invalidateQueries({ queryKey: ['dogodki', lov] }),
  })
}

export function useOdstraniDogodek(lov: string) {
  const o = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('dogodek').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => o.invalidateQueries({ queryKey: ['dogodki', lov] }),
  })
}

export function usePorocilo(lov: string) {
  return useQuery({
    queryKey: ['porocilo', lov],
    queryFn: async () =>
      (await supabase.from('porocilo').select('*').eq('lov_id', lov).maybeSingle()).data as Porocilo | null,
  })
}

export function useShraniOpombe(lov: string) {
  const o = useQueryClient()
  return useMutation({
    mutationFn: async (opombe: string) => {
      const r = await supabase.from('porocilo').upsert({ lov_id: lov, opombe }, { onConflict: 'lov_id' })
      if (r.error) throw r.error
    },
    onSuccess: () => o.invalidateQueries({ queryKey: ['porocilo', lov] }),
  })
}

export function usePotrdiPorocilo(lov: string) {
  const o = useQueryClient()
  return useMutation({
    mutationFn: async (opombe: string | undefined) =>
      obvezno(await supabase.rpc('potrdi_porocilo', { p_lov: lov, p_opombe: opombe })),
    onSuccess: () => {
      o.invalidateQueries({ queryKey: ['porocilo', lov] })
      o.invalidateQueries({ queryKey: kljuciLova.lov(lov) })
      o.invalidateQueries({ queryKey: ['lovi'] })
    },
  })
}

export type CiljRisb = { lov_id: string } | { lovisce_id: string }

export function useRisbe(cilj: CiljRisb) {
  const [stolpec, vrednost] =
    'lov_id' in cilj ? (['lov_id', cilj.lov_id] as const) : (['lovisce_id', cilj.lovisce_id] as const)
  return useQuery({
    queryKey: ['risbe', vrednost],
    queryFn: async () =>
      obvezno(
        await supabase.from('risba').select('*').eq(stolpec, vrednost).order('ustvarjeno'),
      ) as unknown as Risba[],
  })
}

export function useShraniRisbo(cilj: CiljRisb) {
  const o = useQueryClient()
  const vrednost = 'lov_id' in cilj ? cilj.lov_id : cilj.lovisce_id
  return useMutation({
    mutationFn: async ({ id, ...v }: Partial<TablesInsert<'risba'>> & { id?: string }) => {
      const r = id
        ? await supabase.from('risba').update(v).eq('id', id)
        : await supabase.from('risba').insert({ ...(v as TablesInsert<'risba'>), ...cilj })
      if (r.error) throw r.error
    },
    onSuccess: () => o.invalidateQueries({ queryKey: ['risbe', vrednost] }),
  })
}

export function useOdstraniRisbo(cilj: CiljRisb) {
  const o = useQueryClient()
  const vrednost = 'lov_id' in cilj ? cilj.lov_id : cilj.lovisce_id
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('risba').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => o.invalidateQueries({ queryKey: ['risbe', vrednost] }),
  })
}
