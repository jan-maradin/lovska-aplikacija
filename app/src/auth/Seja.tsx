import type { Session, User } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Tables } from '@/lib/database.types'
import { obvezno } from '@/lib/napake'
import { izbrisiVsePakete } from '@/lib/paket'
import { supabase } from '@/lib/supabase'

type Seja = {
  seja: Session | null
  uporabnik: User | null
  profil: Tables<'profil'> | null
  jeAnonimen: boolean
  nalaga: boolean
  odjava: () => Promise<void>
}

const Kontekst = createContext<Seja | null>(null)

export function SejaPonudnik({ children }: { children: ReactNode }) {
  const [seja, nastaviSejo] = useState<Session | null>(null)
  const [nalagaSejo, nastaviNalaganje] = useState(true)
  const odjemalec = useQueryClient()

  useEffect(() => {
    let ziv = true
    supabase.auth.getSession().then(({ data }) => {
      if (!ziv) return
      nastaviSejo(data.session)
      nastaviNalaganje(false)
    })
    const { data } = supabase.auth.onAuthStateChange((dogodek, nova) => {
      nastaviSejo(nova)
      if (dogodek === 'SIGNED_OUT') {
        odjemalec.clear()
        // paketi lovov (imena, telefoni) ne smejo ostati v napravi po odjavi
        void izbrisiVsePakete().catch(() => undefined)
      }
    })
    return () => {
      ziv = false
      data.subscription.unsubscribe()
    }
  }, [odjemalec])

  const uid = seja?.user.id
  const profil = useQuery({
    queryKey: ['profil', uid],
    enabled: !!uid,
    queryFn: async () => obvezno(await supabase.from('profil').select('*').eq('id', uid!).single()),
  })

  const vrednost = useMemo<Seja>(
    () => ({
      seja,
      uporabnik: seja?.user ?? null,
      profil: profil.data ?? null,
      jeAnonimen: !!seja?.user.is_anonymous,
      nalaga: nalagaSejo || (!!uid && profil.isLoading),
      odjava: async () => {
        await supabase.auth.signOut()
      },
    }),
    [seja, profil.data, profil.isLoading, nalagaSejo, uid],
  )

  return <Kontekst.Provider value={vrednost}>{children}</Kontekst.Provider>
}

export function useSeja(): Seja {
  const s = useContext(Kontekst)
  if (!s) throw new Error('useSeja zunaj SejaPonudnik')
  return s
}
