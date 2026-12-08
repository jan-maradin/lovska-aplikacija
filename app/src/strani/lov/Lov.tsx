import { Outlet, useOutletContext, useParams } from 'react-router-dom'
import { useSeja } from '@/auth/Seja'
import { oblikujDatum, oblikujUro } from '@/lib/besedila'
import { sporociloNapake } from '@/lib/napake'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { useLov, usePogoni, useUdelezba, type Lov as TipLova, type Pogon, type Udelezba } from '@/podatki/lov'
import { GlavaStrani } from '@/ui/Glava'
import { Opozorilo } from '@/ui/Kartica'
import { NalaganjeStrani } from '@/ui/Vrtavka'
import { Zavihki } from '@/ui/Zavihki'
import { ZnackaStanja } from './KarticaLova'

export type KontekstLova = {
  lov: TipLova & { lovska_druzina: { ime: string }; lovisce: { id: string; ime: string } }
  udelezba: Udelezba[]
  pogoni: Pogon[]
  moja: Udelezba | null
  jeVodstvoLova: boolean
  zaklenjen: boolean
}

export function useLovKontekst(): KontekstLova {
  return useOutletContext<KontekstLova>()
}

export default function Lov() {
  const { id = '' } = useParams()
  const { uporabnik, jeAnonimen } = useSeja()
  const { jeVodstvo, ld } = useAktivnaLd()
  const lov = useLov(id)
  const udelezba = useUdelezba(id)
  const pogoni = usePogoni(id)

  if (lov.isLoading || udelezba.isLoading || pogoni.isLoading) return <NalaganjeStrani />
  if (lov.error || !lov.data)
    return <Opozorilo>{sporociloNapake(lov.error, 'Lova ni mogoče najti ali nimaš dostopa.')}</Opozorilo>

  const l = lov.data
  const jeVodstvoLova =
    uporabnik?.id === l.vodja_id || uporabnik?.id === l.namestnik_id || (jeVodstvo && ld?.id === l.ld_id)
  const moja = udelezba.data?.find((u) => u.profil_id === uporabnik?.id) ?? null
  const kontekst: KontekstLova = {
    lov: l,
    udelezba: udelezba.data ?? [],
    pogoni: pogoni.data ?? [],
    moja,
    jeVodstvoLova,
    zaklenjen: l.stanje === 'koncan',
  }
  const pot = `/lov/${l.id}`
  const prihodnji = l.stanje !== 'koncan' && l.stanje !== 'odpovedan'

  return (
    <>
      <GlavaStrani
        nazaj={jeAnonimen ? { do: '/gost', oznaka: 'Moji lovi' } : { do: '/lovi', oznaka: 'Lovi' }}
        nadnaslov={
          <span className="flex items-center gap-2 normal-case tracking-normal">
            <ZnackaStanja stanje={l.stanje} />
          </span>
        }
        naslov={l.naziv}
        podnaslov={`${oblikujDatum(l.datum)}${l.zbor_cas ? ` · zbor ob ${oblikujUro(l.zbor_cas)}` : ''} · ${l.lovisce.ime}`}
      />
      <Zavihki
        zavihki={[
          { do: pot, oznaka: 'Pregled', konec: true },
          { do: `${pot}/karta`, oznaka: 'Karta' },
          { do: `${pot}/pogoni`, oznaka: 'Pogoni', stevilo: kontekst.pogoni.length },
          {
            do: `${pot}/udelezenci`,
            oznaka: 'Udeleženci',
            stevilo: kontekst.udelezba.filter((u) => u.odgovor === 'pridem').length,
          },
          ...(jeVodstvoLova || kontekst.pogoni.some((p) => p.razporeditev_objavljena)
            ? [{ do: `${pot}/razporeditev`, oznaka: 'Razporeditev' }]
            : []),
          ...(jeVodstvoLova && prihodnji ? [{ do: `${pot}/zbor`, oznaka: 'Zbor' }] : []),
          ...(moja || jeVodstvoLova ? [{ do: `${pot}/odstrel`, oznaka: 'Odstrel' }] : []),
          ...(jeVodstvoLova || l.stanje === 'koncan' ? [{ do: `${pot}/porocilo`, oznaka: 'Poročilo' }] : []),
        ]}
      />
      <Outlet context={kontekst} />
    </>
  )
}
