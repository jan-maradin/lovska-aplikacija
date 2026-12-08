import { CalendarDays, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { useSeja } from '@/auth/Seja'
import { datumVBazo } from '@/lib/besedila'
import { sporociloNapake } from '@/lib/napake'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { useLovi } from '@/podatki/lov'
import { GlavaStrani } from '@/ui/Glava'
import { GumbPovezava } from '@/ui/Gumb'
import { Kartica, Opozorilo, PraznoStanje, Skelet } from '@/ui/Kartica'
import { KarticaLova } from './KarticaLova'

export default function Lovi() {
  const { ld, lahkoVodiLov } = useAktivnaLd()
  const { uporabnik } = useSeja()
  const lovi = useLovi(ld?.id)

  const [prihajajoci, pretekli] = useMemo(() => {
    const danes = datumVBazo(new Date())
    const vsi = lovi.data ?? []
    const prih = vsi
      .filter((l) => l.datum >= danes && l.stanje !== 'koncan' && l.stanje !== 'odpovedan')
      .sort((a, b) => a.datum.localeCompare(b.datum))
    return [prih, vsi.filter((l) => !prih.includes(l))]
  }, [lovi.data])

  if (!ld) return null
  const kartica = (l: (typeof prihajajoci)[number]) => (
    <KarticaLova
      key={l.id}
      id={l.id}
      naziv={l.naziv}
      datum={l.datum}
      zbor_cas={l.zbor_cas}
      stanje={l.stanje}
      mojOdgovor={l.udelezba.find((u) => u.profil_id === uporabnik?.id)?.odgovor}
      prijavljenih={l.udelezba.filter((u) => u.odgovor === 'pridem').length}
    />
  )

  return (
    <>
      <GlavaStrani
        naslov="Skupni lovi"
        podnaslov={ld.ime}
        dejanja={
          lahkoVodiLov && (
            <GumbPovezava to="/lovi/nov" ikona={<Plus size={18} />}>
              Nov lov
            </GumbPovezava>
          )
        }
      />
      {lovi.error && <Opozorilo className="mb-4">{sporociloNapake(lovi.error)}</Opozorilo>}
      {lovi.isLoading ? (
        <div className="space-y-3">
          <Skelet className="h-24 rounded-2xl" />
          <Skelet className="h-24 rounded-2xl" />
        </div>
      ) : !lovi.data?.length ? (
        <Kartica>
          <PraznoStanje
            ikona={<CalendarDays size={26} />}
            naslov="Ni lovov"
            opis={
              lahkoVodiLov
                ? 'Pripravi prvi skupni lov: pogoni, stojišča, vabila in pravila.'
                : 'Ko te bo vodja povabil na lov, ga boš videl tukaj.'
            }
            dejanje={
              lahkoVodiLov && (
                <GumbPovezava to="/lovi/nov" ikona={<Plus size={18} />}>
                  Nov lov
                </GumbPovezava>
              )
            }
          />
        </Kartica>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-sivo">Prihajajoči</h2>
            {prihajajoci.length ? (
              <div className="grid gap-3 md:grid-cols-2">{prihajajoci.map(kartica)}</div>
            ) : (
              <p className="text-[15px] text-sivo">Ni napovedanih lovov.</p>
            )}
          </section>
          {!!pretekli.length && (
            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-sivo">
                Pretekli in odpovedani
              </h2>
              <div className="grid gap-3 md:grid-cols-2">{pretekli.map(kartica)}</div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
