import { CheckCircle2, CloudDownload, Map } from 'lucide-react'
import { oblikujCas } from '@/lib/besedila'
import { sporociloNapake } from '@/lib/napake'
import { usePaket } from '@/teren/usePaket'
import { Gumb, GumbPovezava } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Opozorilo } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { useLovKontekst } from './Lov'

/** Kartica za prenos lova na telefon (na zboru, dokler je signal) in vstop v pogled na terenu. */
export function BrezSignala() {
  const { lov, moja, jeVodstvoLova } = useLovKontekst()
  const { shranjen, prenos, prenesi } = usePaket(lov.id)
  const obvestila = useObvestila()
  if (!moja && !jeVodstvoLova) return null
  const teče = prenos.faza === 'podatki' || prenos.faza === 'karta'
  // podatke stran osveži sama; »preneseno« je šele, ko je na telefonu tudi karta
  const kartaPrenesena = !!shranjen && shranjen.ploscic > 0
  return (
    <Kartica className="overflow-hidden">
      <KarticaGlava
        naslov="Na terenu brez signala"
        opis="Prenesi lov in karto na telefon, dokler imaš signal ali Wi-Fi na zboru."
      />
      <div className="space-y-3 p-4 sm:p-5">
        {kartaPrenesena ? (
          <div className="flex items-center gap-2 text-sm font-semibold text-gozd-700">
            <CheckCircle2 size={18} /> Preneseno ob {oblikujCas(shranjen.preneseno)}
            <span className="font-normal text-sivo">· {shranjen.ploscic} kosov karte</span>
          </div>
        ) : (
          shranjen && <p className="text-sm text-sivo">Podatki lova so shranjeni, karta še ni prenesena.</p>
        )}
        {prenos.faza === 'karta' && (
          <div aria-live="polite">
            <div className="mb-1 flex justify-between text-[13px] text-sivo">
              <span>Prenašam karto</span>
              <span className="tabular-nums">
                {prenos.opravljeno}/{prenos.vseh}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-pesek-200">
              <div
                className="h-full rounded-full bg-gozd-600 transition-[width]"
                style={{ width: `${(prenos.opravljeno / Math.max(1, prenos.vseh)) * 100}%` }}
              />
            </div>
          </div>
        )}
        {prenos.faza === 'napaka' && <Opozorilo>{sporociloNapake(prenos.napaka)}</Opozorilo>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Gumb
            vrsta={kartaPrenesena ? 'sekundarni' : 'zeleni'}
            ikona={<CloudDownload size={18} />}
            nalaga={teče}
            onClick={() =>
              prenesi()
                .then(() => obvestila.uspeh('Lov in karta sta na telefonu.'))
                .catch(() => undefined)
            }
          >
            {kartaPrenesena ? 'Posodobi' : 'Prenesi za brez signala'}
          </Gumb>
          <GumbPovezava to={`/teren/${lov.id}`} vrsta="primarni" ikona={<Map size={18} />}>
            Odpri teren
          </GumbPovezava>
        </div>
      </div>
    </Kartica>
  )
}
