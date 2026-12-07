import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useSeja } from '@/auth/Seja'
import { sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { kljucClanstev, useAktivnaLd } from '@/postavitev/AktivnaLd'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo } from '@/ui/Kartica'
import { Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'

/** Obrazec za novo lovsko družino; ustvarjalec postane skrbnik in gospodar. */
export function UstvariLd({ ob }: { ob?: () => void }) {
  const [ime, nastaviIme] = useState('')
  const [sedez, nastaviSedez] = useState('')
  const odjemalec = useQueryClient()
  const { uporabnik } = useSeja()
  const { izberi } = useAktivnaLd()
  const obvestila = useObvestila()

  const ustvari = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('ustvari_ld', {
        p_ime: ime.trim(),
        p_sedez: sedez.trim() || undefined,
      })
      if (error) throw error
      return data
    },
    onSuccess: async (ldId) => {
      await odjemalec.invalidateQueries({ queryKey: kljucClanstev(uporabnik?.id) })
      izberi(ldId)
      obvestila.uspeh(`Lovska družina ${ime.trim()} je ustvarjena.`)
      ob?.()
    },
  })

  function poslji(e: FormEvent) {
    e.preventDefault()
    if (ime.trim().length >= 2) ustvari.mutate()
  }

  return (
    <form onSubmit={poslji} className="space-y-4">
      {ustvari.error && <Opozorilo>{sporociloNapake(ustvari.error)}</Opozorilo>}
      <Vnos
        oznaka="Ime lovske družine"
        placeholder="LD Polhov Gradec"
        value={ime}
        onChange={(e) => nastaviIme(e.target.value)}
        obvezno
      />
      <Vnos oznaka="Sedež" placeholder="Kraj" value={sedez} onChange={(e) => nastaviSedez(e.target.value)} />
      <p className="text-[13px] text-sivo">
        Postal boš skrbnik in gospodar. Člane povabiš v naslednjem koraku.
      </p>
      <Gumb type="submit" vrsta="zeleni" polna nalaga={ustvari.isPending} disabled={ime.trim().length < 2}>
        Ustvari lovsko družino
      </Gumb>
    </form>
  )
}
