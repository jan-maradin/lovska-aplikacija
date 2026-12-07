import { useQuery } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSeja } from '@/auth/Seja'
import type { Enums, Tables } from '@/lib/database.types'
import { obvezno } from '@/lib/napake'
import { supabase } from '@/lib/supabase'

export type Clanstvo = {
  ld_id: string
  vloge: Enums<'vloga_ld'>[]
  lovska_druzina: Pick<Tables<'lovska_druzina'>, 'id' | 'ime' | 'sedez'>
}

type AktivnaLd = {
  clanstva: Clanstvo[]
  ld: Clanstvo['lovska_druzina'] | null
  vloge: Enums<'vloga_ld'>[]
  jeSkrbnik: boolean
  jeVodstvo: boolean
  lahkoVodiLov: boolean
  nalaga: boolean
  izberi: (ldId: string) => void
}

const KLJUC = 'lov.aktivnaLd'
const Kontekst = createContext<AktivnaLd | null>(null)

export function kljucClanstev(uid: string | undefined) {
  return ['clanstva', uid] as const
}

export function AktivnaLdPonudnik({ children }: { children: ReactNode }) {
  const { uporabnik, jeAnonimen } = useSeja()
  const uid = uporabnik?.id
  const [izbrana, nastaviIzbrano] = useState<string | null>(() => localStorage.getItem(KLJUC))

  const poizvedba = useQuery({
    queryKey: kljucClanstev(uid),
    enabled: !!uid && !jeAnonimen,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('clanstvo')
          .select('ld_id, vloge, lovska_druzina(id, ime, sedez)')
          .eq('profil_id', uid!)
          .order('ustvarjeno'),
      ) as unknown as Clanstvo[],
  })

  const clanstva = useMemo(() => poizvedba.data ?? [], [poizvedba.data])
  const aktivno = clanstva.find((c) => c.ld_id === izbrana) ?? clanstva[0] ?? null

  useEffect(() => {
    if (aktivno && aktivno.ld_id !== izbrana) {
      localStorage.setItem(KLJUC, aktivno.ld_id)
      nastaviIzbrano(aktivno.ld_id)
    }
  }, [aktivno, izbrana])

  const izberi = useCallback((ldId: string) => {
    localStorage.setItem(KLJUC, ldId)
    nastaviIzbrano(ldId)
  }, [])

  const vrednost = useMemo<AktivnaLd>(() => {
    const vloge = aktivno?.vloge ?? []
    const ima = (...v: Enums<'vloga_ld'>[]) => v.some((x) => vloge.includes(x))
    return {
      clanstva,
      ld: aktivno?.lovska_druzina ?? null,
      vloge,
      jeSkrbnik: ima('skrbnik'),
      jeVodstvo: ima('skrbnik', 'gospodar'),
      lahkoVodiLov: ima('skrbnik', 'gospodar', 'vodja_lova'),
      nalaga: poizvedba.isLoading && !!uid && !jeAnonimen,
      izberi,
    }
  }, [aktivno, clanstva, poizvedba.isLoading, uid, jeAnonimen, izberi])

  return <Kontekst.Provider value={vrednost}>{children}</Kontekst.Provider>
}

export function useAktivnaLd(): AktivnaLd {
  const v = useContext(Kontekst)
  if (!v) throw new Error('useAktivnaLd zunaj AktivnaLdPonudnik')
  return v
}
