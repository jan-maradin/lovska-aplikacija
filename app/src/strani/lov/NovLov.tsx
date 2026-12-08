import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSeja } from '@/auth/Seja'
import { oblikujDatum } from '@/lib/besedila'
import { sporociloNapake } from '@/lib/napake'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { useKopirajLov, useLovi, useNovLov } from '@/podatki/lov'
import { useLovisca } from '@/podatki/lovisce'
import { GlavaStrani } from '@/ui/Glava'
import { Gumb, GumbPovezava } from '@/ui/Gumb'
import { Kartica, Opozorilo, PraznoStanje } from '@/ui/Kartica'
import { Izbira, Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'
import { ObrazecLova } from './ObrazecLova'

export default function NovLov() {
  const { ld, lahkoVodiLov } = useAktivnaLd()
  const { uporabnik } = useSeja()
  const lovisca = useLovisca(ld?.id)
  const lovi = useLovi(ld?.id)
  const nov = useNovLov(ld?.id ?? '', uporabnik?.id ?? '')
  const kopiraj = useKopirajLov(ld?.id ?? '')
  const navigiraj = useNavigate()
  const obvestila = useObvestila()
  const [predloga, nastaviPredlogo] = useState('')
  const [datumKopije, nastaviDatumKopije] = useState('')

  if (!ld) return null
  if (!lahkoVodiLov)
    return <Opozorilo>Lov lahko ustvari gospodar, skrbnik ali član z vlogo vodja lova.</Opozorilo>
  if (lovisca.data && !lovisca.data.length)
    return (
      <Kartica>
        <PraznoStanje
          naslov="Najprej pripravi lovišče"
          opis="Lov potrebuje lovišče s stojišči."
          dejanje={<GumbPovezava to="/lovisce">Na lovišče</GumbPovezava>}
        />
      </Kartica>
    )

  return (
    <>
      <GlavaStrani naslov="Nov skupni lov" nazaj={{ do: '/lovi', oznaka: 'Lovi' }} />
      {!!lovi.data?.length && (
        <Kartica className="mb-5 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 font-bold">
            <Copy size={18} /> Kopiraj prejšnji lov
          </div>
          <p className="mb-3 text-sm text-sivo">Pogoni in stojišča ostanejo, udeleženci ne.</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
            <Izbira oznaka="Lov" value={predloga} onChange={(e) => nastaviPredlogo(e.target.value)}>
              <option value="">Izberi …</option>
              {lovi.data.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.naziv} · {oblikujDatum(l.datum, true)}
                </option>
              ))}
            </Izbira>
            <Vnos
              oznaka="Nov datum"
              type="date"
              value={datumKopije}
              onChange={(e) => nastaviDatumKopije(e.target.value)}
            />
            <Gumb
              vrsta="sekundarni"
              disabled={!predloga || !datumKopije}
              nalaga={kopiraj.isPending}
              onClick={() =>
                kopiraj.mutate(
                  { lov: predloga, datum: datumKopije },
                  {
                    onSuccess: (id) => {
                      obvestila.uspeh('Lov je kopiran kot osnutek.')
                      navigiraj(`/lov/${id}`)
                    },
                    onError: (e) => obvestila.napaka(sporociloNapake(e)),
                  },
                )
              }
            >
              Kopiraj
            </Gumb>
          </div>
        </Kartica>
      )}
      {nov.error && <Opozorilo className="mb-4">{sporociloNapake(nov.error)}</Opozorilo>}
      <ObrazecLova
        ld={ld.id}
        nalaga={nov.isPending}
        oznakaGumba="Ustvari osnutek"
        shrani={(v) =>
          nov.mutate(v, {
            onSuccess: (id) => {
              obvestila.uspeh('Osnutek lova je ustvarjen. Dodaj pogone in povabi udeležence.')
              navigiraj(`/lov/${id}/pogoni`)
            },
          })
        }
      />
    </>
  )
}
