// Poizvedbe in spremembe za LD: člani, povabila, psi.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Enums, Tables, TablesInsert, TablesUpdate } from '@/lib/database.types'
import { obvezno } from '@/lib/napake'
import { supabase } from '@/lib/supabase'

export type ProfilKratko = Pick<Tables<'profil'>, 'id' | 'ime' | 'priimek' | 'telefon'>
export type Clan = {
  id: string
  ld_id: string
  profil_id: string
  vloge: Enums<'vloga_ld'>[]
  profil: ProfilKratko
}
export type Pes = Tables<'pes'> & { lastnik: Pick<Tables<'profil'>, 'id' | 'ime' | 'priimek'> }

export const kljuci = {
  clani: (ld: string) => ['clani', ld] as const,
  povabila: (ld: string) => ['povabila', ld] as const,
  psi: (ld: string) => ['psi', ld] as const,
}

export function useClani(ld: string | undefined) {
  return useQuery({
    queryKey: kljuci.clani(ld ?? ''),
    enabled: !!ld,
    queryFn: async () => {
      const vrstice = obvezno(
        await supabase
          .from('clanstvo')
          .select(
            'id, ld_id, profil_id, vloge, profil:profil!clanstvo_profil_id_fkey(id, ime, priimek, telefon)',
          )
          .eq('ld_id', ld!),
      ) as unknown as Clan[]
      return vrstice.sort((a, b) =>
        `${a.profil.priimek} ${a.profil.ime}`.localeCompare(`${b.profil.priimek} ${b.profil.ime}`, 'sl'),
      )
    },
  })
}

export function useUrediVloge(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, vloge }: { id: string; vloge: Enums<'vloga_ld'>[] }) => {
      const r = await supabase.from('clanstvo').update({ vloge }).eq('id', id).select('id')
      if (r.error) throw r.error
      if (!r.data?.length) throw { code: '42501', message: '' }
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuci.clani(ld) }),
  })
}

export function useOdstraniClana(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('clanstvo').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuci.clani(ld) }),
  })
}

export function usePovabila(ld: string | undefined, omogoceno: boolean) {
  return useQuery({
    queryKey: kljuci.povabila(ld ?? ''),
    enabled: !!ld && omogoceno,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('povabilo_clan')
          .select('*')
          .eq('ld_id', ld!)
          .is('sprejel', null)
          .eq('preklicano', false)
          .gt('potece', new Date().toISOString())
          .order('ustvarjeno', { ascending: false }),
      ),
  })
}

export function useNovoPovabilo(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (
      v: Pick<TablesInsert<'povabilo_clan'>, 'email' | 'vloge'>,
    ): Promise<Tables<'povabilo_clan'>> => {
      const r = await supabase
        .from('povabilo_clan')
        .insert({ ld_id: ld, ...v })
        .select('*')
        .single()
      if (r.error || !r.data) throw r.error ?? new Error('Povabilo ni nastalo')
      return r.data as Tables<'povabilo_clan'>
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuci.povabila(ld) }),
  })
}

export function usePrekliciPovabilo(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('povabilo_clan').update({ preklicano: true }).eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuci.povabila(ld) }),
  })
}

export function povezavaPovabila(zeton: string): string {
  return `${window.location.origin}/povabilo/${zeton}`
}

export function usePsi(ld: string | undefined) {
  return useQuery({
    queryKey: kljuci.psi(ld ?? ''),
    enabled: !!ld,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('pes')
          .select('*, lastnik:profil!pes_lastnik_id_fkey(id, ime, priimek)')
          .eq('ld_id', ld!)
          .order('ime'),
      ) as unknown as Pes[],
  })
}

export function useShraniPsa(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...v }: TablesUpdate<'pes'> & { id?: string }) => {
      const r = id
        ? await supabase.from('pes').update(v).eq('id', id)
        : await supabase.from('pes').insert({ ...(v as TablesInsert<'pes'>), ld_id: ld })
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuci.psi(ld) }),
  })
}

export function useOdstraniPsa(ld: string) {
  const odjemalec = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('pes').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: () => odjemalec.invalidateQueries({ queryKey: kljuci.psi(ld) }),
  })
}
