import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { TicketX, Users } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { PostavitevPrijave } from '@/auth/PostavitevPrijave'
import { useSeja } from '@/auth/Seja'
import { VLOGA_LD } from '@/lib/besedila'
import { obvezno, sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { kljucClanstev, useAktivnaLd } from '@/postavitev/AktivnaLd'
import { Gumb, GumbPovezava } from '@/ui/Gumb'
import { Opozorilo, PraznoStanje } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { NalaganjeStrani } from '@/ui/Vrtavka'

/** Stran povezave povabila v LD: deluje tudi pred prijavo (pokaže ime LD). */
export default function Povabilo() {
  const { zeton = '' } = useParams()
  const { seja, jeAnonimen, uporabnik } = useSeja()
  const { izberi } = useAktivnaLd()
  const odjemalec = useQueryClient()
  const navigiraj = useNavigate()
  const obvestila = useObvestila()

  const info = useQuery({
    queryKey: ['povabilo', zeton],
    queryFn: async () => obvezno(await supabase.rpc('povabilo_info', { p_zeton: zeton }))[0] ?? null,
  })

  const sprejmi = useMutation({
    mutationFn: async () => obvezno(await supabase.rpc('sprejmi_povabilo', { p_zeton: zeton })),
    onSuccess: async (ld) => {
      await odjemalec.invalidateQueries({ queryKey: kljucClanstev(uporabnik?.id) })
      izberi(ld)
      obvestila.uspeh(`Dobrodošel v ${info.data?.ld_ime ?? 'lovski družini'}.`)
      navigiraj('/', { replace: true })
    },
  })

  if (info.isLoading) return <NalaganjeStrani />
  const pot = `/povabilo/${zeton}`

  if (!info.data || !info.data.veljavno)
    return (
      <PostavitevPrijave naslov="Povabilo ni veljavno">
        <PraznoStanje
          ikona={<TicketX size={26} />}
          naslov={info.data ? 'Povezava je potekla ali je že uporabljena' : 'Povezave ne poznamo'}
          opis="Prosi skrbnika lovske družine za novo povabilo."
          dejanje={<GumbPovezava to="/">Na začetek</GumbPovezava>}
        />
      </PostavitevPrijave>
    )

  return (
    <PostavitevPrijave
      naslov={`Povabilo v ${info.data.ld_ime}`}
      podnaslov={`Vloga: ${info.data.vloge.map((v) => VLOGA_LD[v]).join(', ')}`}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-kartica">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-gozd-50 text-gozd-700">
            <Users size={22} />
          </span>
          <div>
            <div className="font-bold">{info.data.ld_ime}</div>
            <div className="text-sm text-sivo">Lovišče, lovi in člani te družine</div>
          </div>
        </div>
        {sprejmi.error && <Opozorilo>{sporociloNapake(sprejmi.error)}</Opozorilo>}
        {seja && !jeAnonimen ? (
          <Gumb
            polna
            velikost="lg"
            vrsta="zeleni"
            nalaga={sprejmi.isPending}
            onClick={() => sprejmi.mutate()}
          >
            Pridruži se
          </Gumb>
        ) : (
          <>
            <GumbPovezava to="/registracija" state={{ naprej: pot }} polna velikost="lg" vrsta="zeleni">
              Ustvari račun
            </GumbPovezava>
            <GumbPovezava to="/prijava" state={{ naprej: pot }} polna velikost="lg" vrsta="sekundarni">
              Že imam račun
            </GumbPovezava>
          </>
        )}
      </div>
    </PostavitevPrijave>
  )
}
