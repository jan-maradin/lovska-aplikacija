import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { useSeja } from '@/auth/Seja'
import { obvezno } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { GlavaStrani } from '@/ui/Glava'
import { Kartica, PraznoStanje, Skelet } from '@/ui/Kartica'
import { KarticaLova } from '../lov/KarticaLova'

/** Začetna stran za goste (anonimna prijava): lovi, na katere so se pridružili. */
export default function GostDomov() {
  const { uporabnik } = useSeja()
  const lovi = useQuery({
    queryKey: ['gost-lovi', uporabnik?.id],
    enabled: !!uporabnik,
    queryFn: async () =>
      obvezno(
        await supabase
          .from('udelezba')
          .select('id, lov:lov(id, naziv, datum, zbor_cas, stanje)')
          .eq('profil_id', uporabnik!.id),
      ) as unknown as {
        id: string
        lov: { id: string; naziv: string; datum: string; zbor_cas: string | null; stanje: 'objavljen' } | null
      }[],
  })
  const vidni = (lovi.data ?? []).filter((u) => u.lov)
  return (
    <>
      <GlavaStrani naslov="Moji lovi" podnaslov="Lovi, na katere si se pridružil kot gost." />
      {lovi.isLoading ? (
        <Skelet className="h-24 rounded-2xl" />
      ) : vidni.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {vidni.map((u) => (
            <KarticaLova key={u.id} {...u.lov!} prijavljenih={0} />
          ))}
        </div>
      ) : (
        <Kartica>
          <PraznoStanje
            ikona={<CalendarDays size={26} />}
            naslov="Ni lovov"
            opis="Dostop gosta poteče dan po lovu. Za nov lov odpri povezavo vodje lova."
          />
        </Kartica>
      )}
    </>
  )
}
