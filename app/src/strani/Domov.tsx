import { CalendarDays, Link2, Mountain, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { useSeja } from '@/auth/Seja'
import { datumVBazo } from '@/lib/besedila'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { useLovi } from '@/podatki/lov'
import { GlavaStrani } from '@/ui/Glava'
import { GumbPovezava } from '@/ui/Gumb'
import { Kartica, KarticaGlava, PraznoStanje, Skelet } from '@/ui/Kartica'
import { KarticaLova } from './lov/KarticaLova'
import { UstvariLd } from './UstvariLd'

function pozdrav(): string {
  const h = new Date().getHours()
  if (h < 10) return 'Dobro jutro'
  if (h < 18) return 'Dober dan'
  return 'Dober večer'
}

export function Domov() {
  const { profil, uporabnik } = useSeja()
  const { ld, nalaga, lahkoVodiLov } = useAktivnaLd()
  const lovi = useLovi(ld?.id)
  const prihajajoci = useMemo(() => {
    const danes = datumVBazo(new Date())
    return (lovi.data ?? [])
      .filter(
        (l) =>
          l.datum >= danes &&
          (l.stanje === 'objavljen' ||
            l.stanje === 'v_teku' ||
            (l.stanje === 'osnutek' && l.vodja_id === uporabnik?.id)),
      )
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .slice(0, 4)
  }, [lovi.data, uporabnik?.id])
  const naslov = `${pozdrav()}${profil?.ime ? `, ${profil.ime}` : ''}`

  if (nalaga)
    return (
      <div className="space-y-4">
        <Skelet className="h-9 w-64" />
        <Skelet className="h-40 w-full rounded-2xl" />
      </div>
    )

  if (!ld)
    return (
      <>
        <GlavaStrani naslov={naslov} podnaslov="Za začetek potrebuješ lovsko družino." />
        <div className="grid gap-4 md:grid-cols-2">
          <Kartica>
            <KarticaGlava naslov="Nova lovska družina" opis="Za starešino, tajnika ali gospodarja." />
            <div className="p-4 sm:p-5">
              <UstvariLd />
            </div>
          </Kartica>
          <Kartica className="flex flex-col">
            <KarticaGlava naslov="Imaš povabilo?" opis="Za člane obstoječe družine." />
            <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
              <div className="flex gap-3 text-[15px] text-sivo">
                <Link2 className="mt-0.5 shrink-0 text-gozd-600" size={20} />
                <p>
                  Skrbnik ti pošlje povezavo za pridružitev. Odpri jo na tej napravi in samodejno boš dodan v
                  družino.
                </p>
              </div>
              <div className="rounded-xl bg-pesek-100 px-4 py-3 text-[13px] text-sivo">
                Gostje in gonjači na skupnem lovu ne potrebujejo računa: pridružijo se s povezavo ali QR kodo
                vodje lova.
              </div>
            </div>
          </Kartica>
        </div>
      </>
    )

  return (
    <>
      <GlavaStrani
        naslov={naslov}
        podnaslov={ld.ime}
        dejanja={
          lahkoVodiLov && (
            <GumbPovezava to="/lovi/nov" ikona={<Plus size={18} />}>
              Nov lov
            </GumbPovezava>
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-sivo">Prihajajoči lovi</h2>
          {lovi.isLoading ? (
            <Skelet className="h-24 rounded-2xl" />
          ) : prihajajoci.length ? (
            <div className="space-y-3">
              {prihajajoci.map((l) => (
                <KarticaLova
                  key={l.id}
                  {...l}
                  mojOdgovor={l.udelezba.find((u) => u.profil_id === uporabnik?.id)?.odgovor}
                  prijavljenih={l.udelezba.filter((u) => u.odgovor === 'pridem').length}
                />
              ))}
            </div>
          ) : (
            <Kartica>
              <PraznoStanje
                ikona={<CalendarDays size={26} />}
                naslov="Ni napovedanih lovov"
                opis="Ko te vodja povabi, se lov pokaže tukaj."
              />
            </Kartica>
          )}
        </section>
        <Kartica className="h-fit overflow-hidden">
          <div className="relative h-48 overflow-hidden">
            <img src="/karta/pregled_vegetacija.jpg" alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-white/80">
                <Mountain size={15} /> Lovišče
              </div>
              <div className="text-lg font-bold leading-tight">Relief, gozd, plastnice in stojišča</div>
            </div>
          </div>
          <div className="p-4">
            <GumbPovezava to="/lovisce" vrsta="sekundarni" polna>
              Odpri karto lovišča
            </GumbPovezava>
          </div>
        </Kartica>
      </div>
    </>
  )
}
