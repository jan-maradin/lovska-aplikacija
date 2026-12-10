// Lov, udeležba, pogoni in stojišča pogona.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Enums, Tables, TablesInsert, TablesUpdate } from '@/lib/database.types'
import type { Crta, Poligon, Tocka, VecCrt } from '@/lib/geo'
import { obvezno } from '@/lib/napake'
import { supabase } from '@/lib/supabase'

// Žetonov (povezava za goste, QR zbora, osebna povezava gosta) aplikacija ne bere iz tabel:
// vidi jih samo vodstvo prek RPC zetoni_lova. Zato izrecni seznami stolpcev namesto '*'.
export const STOLPCI_LOVA =
  'id, ld_id, lovisce_id, naziv, datum, zbor_cas, zbor_kraj, zbor_opis, opomba, pravila, vodja_id, ' +
  'namestnik_id, stanje, rok_prijave, max_mest, predloga_iz, divji_prasic, kontrolni_seznam, ustvaril, ' +
  'ustvarjeno, spremenjeno, razlicica'
export const STOLPCI_UDELEZBE =
  'id, lov_id, profil_id, gost_ime, gost_telefon, gostitelj_id, je_gost, odgovor, odgovorjeno_ob, ' +
  'zelena_vloga, vloga_potrjena, dodatne_naloge, prisoten_ob, pravila_potrjena_ob, mentor_udelezba_id, ' +
  'opomba, ustvaril, ustvarjeno, spremenjeno, razlicica'

export type Lov = Omit<Tables<'lov'>, 'zbor_kraj' | 'zeton_gostje' | 'zeton_zbor'> & {
  zbor_kraj: Tocka | null
}
export type Udelezba = Omit<Tables<'udelezba'>, 'zeton_prevzema'> & {
  profil: Pick<Tables<'profil'>, 'id' | 'ime' | 'priimek' | 'telefon'> | null
  psi: { id: string; pes_id: string | null; ime_psa: string | null; pes: { ime: string } | null }[]
}
export type StojiscePogona = Omit<Tables<'stojisce_pogona'>, 'polozaj'> & { polozaj: Tocka }
export type Pogon = Omit<Tables<'pogon'>, 'obmocje' | 'smer_gonje' | 'pot_gonjacev'> & {
  obmocje: Poligon | null
  smer_gonje: Crta | null
  pot_gonjacev: VecCrt | null
  stojisca: StojiscePogona[]
}

export const kljuciLova = {
  lovi: (ld: string) => ['lovi', ld] as const,
  lov: (id: string) => ['lov', id] as const,
  udelezba: (lov: string) => ['udelezba', lov] as const,
  pogoni: (lov: string) => ['pogoni', lov] as const,
}

export function useLovi(ld: string | undefined) {
  return useQuery({
    queryKey: kljuciLova.lovi(ld ?? ''),
    enabled: !!ld,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('lov')
          .select(`${STOLPCI_LOVA}, udelezba(id, profil_id, odgovor, je_gost, zelena_vloga)`)
          .eq('ld_id', ld!)
          .order('datum', { ascending: false }),
      ) as unknown as (Lov & {
        udelezba: Pick<Udelezba, 'id' | 'profil_id' | 'odgovor' | 'je_gost' | 'zelena_vloga'>[]
      })[],
  })
}

export function useLov(id: string | undefined) {
  return useQuery({
    queryKey: kljuciLova.lov(id ?? ''),
    enabled: !!id,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('lov')
          .select(`${STOLPCI_LOVA}, lovska_druzina(ime), lovisce(id, ime)`)
          .eq('id', id!)
          .single(),
      ) as unknown as Lov & { lovska_druzina: { ime: string }; lovisce: { id: string; ime: string } },
  })
}

export function useUdelezba(lov: string | undefined) {
  return useQuery({
    queryKey: kljuciLova.udelezba(lov ?? ''),
    enabled: !!lov,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('udelezba')
          .select(
            `${STOLPCI_UDELEZBE}, profil:profil!udelezba_profil_id_fkey(id, ime, priimek, telefon), psi:udelezba_pes(id, pes_id, ime_psa, pes(ime))`,
          )
          .eq('lov_id', lov!)
          .order('ustvarjeno'),
      ) as unknown as Udelezba[],
  })
}

export function usePogoni(lov: string | undefined) {
  return useQuery({
    queryKey: kljuciLova.pogoni(lov ?? ''),
    enabled: !!lov,
    queryFn: async () => {
      const p = obvezno(
        await supabase
          .from('pogon')
          .select('*, stojisca:stojisce_pogona(*)')
          .eq('lov_id', lov!)
          .order('zap_st'),
      ) as unknown as Pogon[]
      for (const x of p)
        x.stojisca.sort(
          (a, b) => a.zaporedje - b.zaporedje || a.oznaka.localeCompare(b.oznaka, 'sl', { numeric: true }),
        )
      return p
    },
  })
}

function useOsvezi(lov?: string, ld?: string) {
  const o = useQueryClient()
  return () => {
    if (lov) {
      o.invalidateQueries({ queryKey: kljuciLova.lov(lov) })
      o.invalidateQueries({ queryKey: kljuciLova.udelezba(lov) })
      o.invalidateQueries({ queryKey: kljuciLova.pogoni(lov) })
    }
    o.invalidateQueries({ queryKey: ld ? kljuciLova.lovi(ld) : ['lovi'] })
  }
}

export function useNovLov(ld: string, vodja: string) {
  const osvezi = useOsvezi(undefined, ld)
  return useMutation({
    mutationFn: async (v: Omit<TablesInsert<'lov'>, 'ld_id'>): Promise<string> => {
      const r = await supabase
        .from('lov')
        .insert({ ...v, ld_id: ld, vodja_id: v.vodja_id ?? vodja })
        .select('id')
        .single()
      if (r.error || !r.data) throw r.error
      const id = (r.data as { id: string }).id
      const u = await supabase.from('udelezba').insert({
        lov_id: id,
        profil_id: v.vodja_id ?? vodja,
        odgovor: 'pridem',
        odgovorjeno_ob: new Date().toISOString(),
        zelena_vloga: 'strelec',
      })
      if (u.error) throw u.error
      return id
    },
    onSuccess: osvezi,
  })
}

export function useKopirajLov(ld: string) {
  const osvezi = useOsvezi(undefined, ld)
  return useMutation({
    mutationFn: async (v: { lov: string; datum: string; naziv?: string }) =>
      obvezno(await supabase.rpc('kopiraj_lov', { p_lov: v.lov, p_datum: v.datum, p_naziv: v.naziv })),
    onSuccess: osvezi,
  })
}

export function useUrediLov(id: string, ld?: string) {
  const osvezi = useOsvezi(id, ld)
  return useMutation({
    mutationFn: async (v: TablesUpdate<'lov'>) => {
      const r = await supabase.from('lov').update(v).eq('id', id).select('id')
      if (r.error) throw r.error
      if (!r.data?.length) throw { code: '42501', message: '' }
    },
    onSuccess: osvezi,
  })
}

export function useIzbrisiLov(ld: string) {
  const osvezi = useOsvezi(undefined, ld)
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('lov').delete().eq('id', id).select('id')
      if (r.error) throw r.error
      if (!r.data?.length) throw { code: '42501', message: 'Izbrisati je mogoče le osnutek.' }
    },
    onSuccess: osvezi,
  })
}

export function useOdgovori(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (v: {
      odgovor: Enums<'odgovor_vabila'>
      vloga?: Enums<'vloga_lova'>
      psi?: string[]
      opomba?: string
    }) =>
      obvezno(
        await supabase.rpc('odgovori_na_vabilo', {
          p_lov: lov,
          p_odgovor: v.odgovor,
          p_vloga: v.vloga,
          p_psi: v.psi,
          p_opomba: v.opomba,
        }),
      ),
    onSuccess: osvezi,
  })
}

export function usePotrdiPravila(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async () => obvezno(await supabase.rpc('potrdi_pravila', { p_lov: lov })),
    onSuccess: osvezi,
  })
}

export function useDodajGosta(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (v: { ime: string; telefon?: string; vloga: Enums<'vloga_lova'> }) =>
      obvezno(
        await supabase.rpc('dodaj_gosta', {
          p_lov: lov,
          p_ime: v.ime,
          p_telefon: v.telefon,
          p_vloga: v.vloga,
        }),
      ),
    onSuccess: osvezi,
  })
}

export function usePovabi(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (profili: string[]) => {
      const r = await supabase.from('udelezba').insert(
        profili.map((p) => ({ lov_id: lov, profil_id: p })),
        { defaultToNull: false },
      )
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function useUrediUdelezbo(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async ({ id, ...v }: TablesUpdate<'udelezba'> & { id: string }) => {
      const r = await supabase.from('udelezba').update(v).eq('id', id).select('id')
      if (r.error) throw r.error
      if (!r.data?.length) throw { code: '42501', message: '' }
    },
    onSuccess: osvezi,
  })
}

export function useOdstraniUdelezbo(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('udelezba').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function useShraniPogon(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async ({ id, ...v }: Partial<TablesInsert<'pogon'>> & { id?: string }): Promise<string> => {
      if (id) {
        const r = await supabase.from('pogon').update(v).eq('id', id)
        if (r.error) throw r.error
        return id
      }
      const r = await supabase
        .from('pogon')
        .insert({ ...(v as TablesInsert<'pogon'>), lov_id: lov })
        .select('id')
        .single()
      if (r.error || !r.data) throw r.error
      return (r.data as { id: string }).id
    },
    onSuccess: osvezi,
  })
}

export function useOdstraniPogon(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('pogon').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

/** Zamenja stojišča pogona z izbranimi (ohrani obstoječa, doda nova, odstrani izpuščena). */
export function useNastaviStojisca(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (v: {
      pogon: string
      obstojeca: StojiscePogona[]
      izbrana: { stalna_tocka_id: string | null; oznaka: string; polozaj: string }[]
    }) => {
      const ostanejo = new Set(v.izbrana.map((s) => s.stalna_tocka_id).filter(Boolean))
      const odstrani = v.obstojeca
        .filter((s) => s.stalna_tocka_id && !ostanejo.has(s.stalna_tocka_id))
        .map((s) => s.id)
      if (odstrani.length) {
        const r = await supabase.from('stojisce_pogona').delete().in('id', odstrani)
        if (r.error) throw r.error
      }
      const ze = new Set(v.obstojeca.map((s) => s.stalna_tocka_id))
      const nova = v.izbrana
        .map((s, i) => ({ ...s, zaporedje: i }))
        .filter((s) => !s.stalna_tocka_id || !ze.has(s.stalna_tocka_id))
      if (nova.length) {
        const r = await supabase.from('stojisce_pogona').insert(
          nova.map((s) => ({ ...s, pogon_id: v.pogon })),
          { defaultToNull: false },
        )
        if (r.error) throw r.error
      }
      // vrstni red na liniji (za leve in desne sosede)
      const poId = new Map(v.izbrana.map((s, i) => [s.stalna_tocka_id, i]))
      for (const s of v.obstojeca) {
        const i = s.stalna_tocka_id ? poId.get(s.stalna_tocka_id) : undefined
        if (i !== undefined && i !== s.zaporedje) {
          const r = await supabase.from('stojisce_pogona').update({ zaporedje: i }).eq('id', s.id)
          if (r.error) throw r.error
        }
      }
    },
    onSuccess: osvezi,
  })
}

/** Povezava za goste in koda zbora: samo za vodstvo lova (RPC preveri pravice). */
export function useZetoniLova(lov: string, omogoceno: boolean) {
  return useQuery({
    queryKey: ['zetoni-lova', lov],
    enabled: omogoceno,
    queryFn: async () => {
      const vrstice = obvezno(await supabase.rpc('zetoni_lova', { p_lov: lov }))
      const z = vrstice[0]
      if (!z) throw { code: 'P0002', message: '' }
      return z
    },
  })
}

/** Nova povezava za goste; stara preneha delovati. */
export function useZamenjajZetonGostje(lov: string) {
  const o = useQueryClient()
  return useMutation({
    mutationFn: async () => obvezno(await supabase.rpc('zamenjaj_zeton_gostje', { p_lov: lov })),
    onSuccess: () => o.invalidateQueries({ queryKey: ['zetoni-lova', lov] }),
  })
}

export function povezavaZaGoste(zeton: string): string {
  return `${window.location.origin}/pridruzi/${zeton}`
}
export function povezavaPrevzema(zeton: string): string {
  return `${window.location.origin}/prevzem/${zeton}`
}

export { imeUdelezenca, prestej } from '@/lib/udelezba'

// ---------------------------------------------------------------------------
// Razporeditev, žreb, zbor
// ---------------------------------------------------------------------------
export type Razporeditev = Tables<'razporeditev'>

export function useRazporeditev(lov: string, pogoni: readonly string[]) {
  return useQuery({
    queryKey: ['razporeditev', lov, pogoni.join(',')],
    enabled: pogoni.length > 0,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('razporeditev')
          .select('*')
          .in('pogon_id', pogoni as string[]),
      ) as Razporeditev[],
  })
}

function useOsveziRazporeditev(lov: string) {
  const o = useQueryClient()
  return () => {
    o.invalidateQueries({ queryKey: ['razporeditev', lov] })
    o.invalidateQueries({ queryKey: kljuciLova.pogoni(lov) })
  }
}

/** Postavi udeleženca na stojišče ali v vlogo brez stojišča; prejšnji na tem stojišču postane prost. */
export function useDodeli(lov: string) {
  const osvezi = useOsveziRazporeditev(lov)
  return useMutation({
    mutationFn: async (v: {
      pogon: string
      udelezba: string
      stojisce: string | null
      vloga?: Enums<'vloga_lova'>
    }) => {
      const odstrani = supabase.from('razporeditev').delete().eq('pogon_id', v.pogon)
      const r1 = v.stojisce
        ? await odstrani.or(`udelezba_id.eq.${v.udelezba},stojisce_pogona_id.eq.${v.stojisce}`)
        : await odstrani.eq('udelezba_id', v.udelezba)
      if (r1.error) throw r1.error
      const r2 = await supabase.from('razporeditev').insert({
        pogon_id: v.pogon,
        udelezba_id: v.udelezba,
        stojisce_pogona_id: v.stojisce,
        vloga: v.stojisce ? 'strelec' : (v.vloga ?? 'strelec'),
      })
      if (r2.error) throw r2.error
    },
    onSuccess: osvezi,
  })
}

export function useOdstraniRazporeditev(lov: string) {
  const osvezi = useOsveziRazporeditev(lov)
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.from('razporeditev').delete().eq('id', id)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function useNastavljac(lov: string) {
  const osvezi = useOsveziRazporeditev(lov)
  return useMutation({
    mutationFn: async (v: { id: string; nastavljac: string | null }) => {
      const r = await supabase.from('razporeditev').update({ nastavljac_id: v.nastavljac }).eq('id', v.id)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function useZaklepStojisca(lov: string) {
  const osvezi = useOsveziRazporeditev(lov)
  return useMutation({
    mutationFn: async (v: { stojisce: string; udelezba: string | null }) => {
      const r = await supabase
        .from('stojisce_pogona')
        .update({ zaklenjeno_za: v.udelezba })
        .eq('id', v.stojisce)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function useZreb(lov: string) {
  const osvezi = useOsveziRazporeditev(lov)
  return useMutation({
    mutationFn: async (pogon: string) =>
      obvezno(await supabase.rpc('izvedi_zreb', { p_pogon: pogon })) as {
        dodeljenih: number
        brez_stojisca: number
        prostih_stojisc: number
      },
    onSuccess: osvezi,
  })
}

export function useObjaviRazporeditev(lov: string) {
  const osvezi = useOsveziRazporeditev(lov)
  return useMutation({
    mutationFn: async (v: { pogoni: string[]; objavljeno: boolean }) => {
      const r = await supabase
        .from('pogon')
        .update({ razporeditev_objavljena: v.objavljeno })
        .in('id', v.pogoni)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function usePrisotnost(lov: string) {
  const osvezi = useOsvezi(lov)
  return useMutation({
    mutationFn: async (v: { udelezba: string; prisoten: boolean }) => {
      const r = await supabase
        .from('udelezba')
        .update({
          prisoten_ob: v.prisoten ? new Date().toISOString() : null,
          ...(v.prisoten ? { odgovor: 'pridem' as const } : {}),
        })
        .eq('id', v.udelezba)
      if (r.error) throw r.error
    },
    onSuccess: osvezi,
  })
}

export function povezavaPrisotnosti(zeton: string): string {
  return `${window.location.origin}/prisotnost/${zeton}`
}

export type KontrolniSeznam = Partial<
  Record<'nagovor' | 'pravila' | 'prva_pomoc' | 'odvoz' | 'razkuzevanje', string>
>

/** Shrani ali odstrani pot gonjača (vodnika psa) v pogonu. `pot` je EWKT ali null. */
export function useShraniPotGonjaca(lov: string) {
  const o = useQueryClient()
  return useMutation({
    mutationFn: async (v: { razporeditev: string; pot: string | null }) => {
      const r = await supabase
        .from('razporeditev')
        .update({ pot: v.pot })
        .eq('id', v.razporeditev)
        .select('id')
      if (r.error) throw r.error
      if (!r.data?.length) throw { code: '42501', message: '' }
    },
    onSuccess: () => o.invalidateQueries({ queryKey: ['razporeditev', lov] }),
  })
}
