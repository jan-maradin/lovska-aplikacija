import { Link2, Mountain } from 'lucide-react'
import { useSeja } from '@/auth/Seja'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { GlavaStrani } from '@/ui/Glava'
import { GumbPovezava } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Skelet } from '@/ui/Kartica'
import { UstvariLd } from './UstvariLd'

function pozdrav(): string {
  const h = new Date().getHours()
  if (h < 10) return 'Dobro jutro'
  if (h < 18) return 'Dober dan'
  return 'Dober večer'
}

export function Domov() {
  const { profil } = useSeja()
  const { ld, nalaga } = useAktivnaLd()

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
        <GlavaStrani
          naslov={`${pozdrav()}${profil?.ime ? `, ${profil.ime}` : ''}`}
          podnaslov="Za začetek potrebuješ lovsko družino."
        />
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
      <GlavaStrani naslov={`${pozdrav()}${profil?.ime ? `, ${profil.ime}` : ''}`} podnaslov={ld.ime} />
      <Kartica className="overflow-hidden">
        <div className="relative h-44 overflow-hidden sm:h-56">
          <img src="/karta/pregled_vegetacija.jpg" alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 text-white">
            <div>
              <div className="flex items-center gap-2 text-[13px] font-semibold text-white/80">
                <Mountain size={15} /> Lovišče
              </div>
              <div className="text-lg font-bold">Karta reliefa, gozda in plastnic</div>
            </div>
            <GumbPovezava to="/lovisce" vrsta="sekundarni" velikost="sm">
              Odpri karto
            </GumbPovezava>
          </div>
        </div>
      </Kartica>
    </>
  )
}
