import { useMutation, useQuery } from '@tanstack/react-query'
import { CalendarDays, TicketX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PostavitevPrijave } from '@/auth/PostavitevPrijave'
import { useSeja } from '@/auth/Seja'
import { oblikujDatum, oblikujUro, VLOGA_LOVA } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { obvezno, sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo, PraznoStanje } from '@/ui/Kartica'
import { Segment, Vnos } from '@/ui/Polja'
import { NalaganjeStrani } from '@/ui/Vrtavka'

async function zagotoviSejo(imaSejo: boolean) {
  if (imaSejo) return
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw error
}

function useLovPoZetonu(zeton: string) {
  return useQuery({
    queryKey: ['lov-po-zetonu', zeton],
    queryFn: async () => obvezno(await supabase.rpc('lov_po_zetonu', { p_zeton: zeton }))[0] ?? null,
  })
}

function GlavaLova({
  naziv,
  datum,
  zbor,
  ld,
}: {
  naziv: string
  datum: string
  zbor: string | null
  ld: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-kartica">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-besedilo text-white">
        <CalendarDays size={22} />
      </span>
      <div className="min-w-0">
        <div className="truncate font-bold">{naziv}</div>
        <div className="text-sm text-sivo">
          {oblikujDatum(datum)}
          {zbor && ` · zbor ob ${oblikujUro(zbor)}`}
        </div>
        <div className="text-[13px] text-sivo">{ld}</div>
      </div>
    </div>
  )
}

function Neveljavno({ zaprt }: { zaprt?: boolean }) {
  return (
    <PostavitevPrijave naslov={zaprt ? 'Lov je zaključen' : 'Povezava ni veljavna'}>
      <PraznoStanje
        ikona={<TicketX size={26} />}
        naslov={zaprt ? 'Pridružitev ni več mogoča' : 'Povezave ne poznamo'}
        opis="Za novo povezavo vprašaj vodjo lova."
      />
    </PostavitevPrijave>
  )
}

/** Gost ali gonjač brez računa: povezava ali QR vodje lova. */
export function Pridruzi() {
  const { zeton = '' } = useParams()
  const { seja, profil } = useSeja()
  const info = useLovPoZetonu(zeton)
  const navigiraj = useNavigate()
  const [v, nastavi] = useState({ ime: '', telefon: '', vloga: 'gonjac' as Enums<'vloga_lova'> })
  const pridruzi = useMutation({
    mutationFn: async () => {
      await zagotoviSejo(!!seja)
      return obvezno(
        await supabase.rpc('pridruzi_se_lovu', {
          p_zeton: zeton,
          p_ime: v.ime.trim() || `${profil?.ime ?? ''} ${profil?.priimek ?? ''}`.trim(),
          p_telefon: v.telefon.trim() || undefined,
          p_vloga: v.vloga,
        }),
      )
    },
    onSuccess: () => navigiraj(`/lov/${info.data!.lov_id}`, { replace: true }),
  })

  if (info.isLoading) return <NalaganjeStrani />
  if (!info.data || info.data.vrsta !== 'gost') return <Neveljavno />
  if (!info.data.odprt) return <Neveljavno zaprt />

  function poslji(e: FormEvent) {
    e.preventDefault()
    pridruzi.mutate()
  }

  return (
    <PostavitevPrijave
      naslov="Pridruži se lovu"
      podnaslov="Račun ni potreben. Ime in telefon vidijo vodja in udeleženci tega lova."
    >
      <form onSubmit={poslji} className="space-y-4">
        <GlavaLova
          naziv={info.data.naziv}
          datum={info.data.datum}
          zbor={info.data.zbor_cas}
          ld={info.data.ld_ime}
        />
        {pridruzi.error && <Opozorilo>{sporociloNapake(pridruzi.error)}</Opozorilo>}
        <Vnos
          oznaka="Ime in priimek"
          autoComplete="name"
          value={v.ime}
          onChange={(e) => nastavi({ ...v, ime: e.target.value })}
          obvezno={!profil?.ime}
        />
        <Vnos
          oznaka="Telefon"
          type="tel"
          autoComplete="tel"
          value={v.telefon}
          onChange={(e) => nastavi({ ...v, telefon: e.target.value })}
          namig="Za klic na dan lova."
        />
        <div>
          <div className="mb-1.5 text-sm font-semibold">Na lovu bom</div>
          <Segment
            oznaka="Vloga"
            velikost="sm"
            vrednost={v.vloga}
            ob={(vloga) => nastavi({ ...v, vloga })}
            moznosti={(['gonjac', 'gonjac_z_orozjem', 'vodnik_psa', 'strelec'] as const).map((x) => ({
              vrednost: x,
              oznaka: VLOGA_LOVA[x].replace('Gonjač z orožjem', 'Z orožjem'),
            }))}
          />
        </div>
        <Gumb
          type="submit"
          polna
          velikost="lg"
          vrsta="zeleni"
          nalaga={pridruzi.isPending}
          disabled={!v.ime.trim() && !profil?.ime}
        >
          Pridruži se
        </Gumb>
      </form>
    </PostavitevPrijave>
  )
}

/** Gost, ki ga je dodal član: osebna povezava prevzame pripravljeno udeležbo. */
export function Prevzem() {
  const { zeton = '' } = useParams()
  const { seja } = useSeja()
  const info = useLovPoZetonu(zeton)
  const navigiraj = useNavigate()
  const prevzemi = useMutation({
    mutationFn: async () => {
      await zagotoviSejo(!!seja)
      return obvezno(await supabase.rpc('prevzemi_udelezbo', { p_zeton: zeton }))
    },
    onSuccess: (lov) => navigiraj(`/lov/${lov}`, { replace: true }),
  })

  if (info.isLoading) return <NalaganjeStrani />
  if (!info.data || info.data.vrsta !== 'prevzem') return <Neveljavno />

  return (
    <PostavitevPrijave
      naslov="Vabilo na skupni lov"
      podnaslov="Član lovske družine te je dodal kot gosta. Račun ni potreben."
    >
      <div className="space-y-4">
        <GlavaLova
          naziv={info.data.naziv}
          datum={info.data.datum}
          zbor={info.data.zbor_cas}
          ld={info.data.ld_ime}
        />
        {prevzemi.error && <Opozorilo>{sporociloNapake(prevzemi.error)}</Opozorilo>}
        {info.data.odprt ? (
          <Gumb
            polna
            velikost="lg"
            vrsta="zeleni"
            nalaga={prevzemi.isPending}
            onClick={() => prevzemi.mutate()}
          >
            Odpri lov
          </Gumb>
        ) : (
          <Opozorilo ton="modra">
            Povezava je že uporabljena ali je lov zaključen. Če si to ti, odpri aplikacijo na istem telefonu.
          </Opozorilo>
        )}
      </div>
    </PostavitevPrijave>
  )
}
