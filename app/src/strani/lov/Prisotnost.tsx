import { useMutation } from '@tanstack/react-query'
import { CheckCircle2 } from 'lucide-react'
import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { obvezno, sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { GumbPovezava } from '@/ui/Gumb'
import { Kartica, Opozorilo, PraznoStanje } from '@/ui/Kartica'
import { NalaganjeStrani } from '@/ui/Vrtavka'

/** Udeleženec skenira QR na zboru: zabeleži prisotnost in odpre lov. */
export default function Prisotnost() {
  const { zeton = '' } = useParams()
  const prijava = useMutation({
    mutationFn: async () => obvezno(await supabase.rpc('prijavi_prisotnost', { p_zeton_zbor: zeton })),
  })
  const { mutate } = prijava
  useEffect(() => mutate(), [mutate])

  if (prijava.isPending || prijava.isIdle) return <NalaganjeStrani besedilo="Beležim prisotnost …" />
  if (prijava.error) return <Opozorilo>{sporociloNapake(prijava.error)}</Opozorilo>
  return (
    <Kartica>
      <PraznoStanje
        ikona={<CheckCircle2 size={28} className="text-gozd-600" />}
        naslov="Prisotnost je zabeležena"
        opis="Vodja vidi, da si na zboru. Ko bo razporeditev objavljena, boš videl svoje stojišče."
        dejanje={<GumbPovezava to={`/lov/${prijava.data}`}>Odpri lov</GumbPovezava>}
      />
    </Kartica>
  )
}
