import { useMemo, useState } from 'react'
import { Karta } from '@/karta/Karta'
import { KlikNaKarto, latLngTocke, SlojObmocja, SlojTock } from '@/karta/sloji'
import type { LatLng, VecPoligonov } from '@/lib/geo'
import type { StalnaTocka } from '@/podatki/lovisce'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'

/** Izbira točke (npr. kraj zbora): klik na karto ali na obstoječo točko lovišča. */
export function IzbiraTockeNaKarti({
  odprt,
  zapri,
  izbrano,
  tocke,
  meja,
  potrdi,
  naslov,
}: {
  odprt: boolean
  zapri: () => void
  izbrano: LatLng | null
  tocke: StalnaTocka[]
  meja: VecPoligonov | null
  potrdi: (p: LatLng) => void
  naslov: string
}) {
  const [p, nastavi] = useState<LatLng | null>(izbrano)
  const oznake = useMemo(
    () => [
      ...tocke.map((t) => ({
        id: t.id,
        polozaj: latLngTocke(t.polozaj),
        besedilo: t.tip === 'stojisce' || t.tip === 'preza' ? (t.stevilka ?? t.ime ?? '•') : (t.ime ?? ''),
        razred: `tip-${t.tip}`,
      })),
      ...(p ? [{ id: '__izbrano', polozaj: p, besedilo: '★', razred: 'izbrano' }] : []),
    ],
    [tocke, p],
  )
  return (
    <Dialog
      odprt={odprt}
      zapri={zapri}
      naslov={naslov}
      opis="Klikni na karto ali na obstoječo točko lovišča."
      sirina="lg"
      noga={
        <>
          <Gumb vrsta="sekundarni" onClick={zapri}>
            Prekliči
          </Gumb>
          <Gumb disabled={!p} onClick={() => p && potrdi(p)}>
            Izberi
          </Gumb>
        </>
      }
    >
      <Karta className="h-[55dvh] rounded-xl" okvir={p ? [p, p] : undefined}>
        <SlojObmocja geometrija={meja} prilagodi={!p} />
        <SlojTock
          tocke={oznake}
          ob={(id) => {
            const t = tocke.find((x) => x.id === id)
            if (t) nastavi(latLngTocke(t.polozaj))
          }}
        />
        <KlikNaKarto ob={nastavi} />
      </Karta>
    </Dialog>
  )
}
