import type { ReactNode } from 'react'
import { Dialog } from './Dialog'
import { Gumb } from './Gumb'

/** Potrditev nepovratnega dejanja (odstrani, prekliči …). */
export function Potrditev({
  odprt,
  zapri,
  naslov,
  opis,
  potrdi,
  oznakaPotrditve = 'Potrdi',
  nevarno = true,
  nalaga,
}: {
  odprt: boolean
  zapri: () => void
  naslov: ReactNode
  opis?: ReactNode
  potrdi: () => void
  oznakaPotrditve?: string
  nevarno?: boolean
  nalaga?: boolean
}) {
  return (
    <Dialog
      odprt={odprt}
      zapri={zapri}
      naslov={naslov}
      sirina="sm"
      noga={
        <>
          <Gumb vrsta="sekundarni" onClick={zapri}>
            Prekliči
          </Gumb>
          <Gumb vrsta={nevarno ? 'nevarni' : 'primarni'} onClick={potrdi} nalaga={nalaga}>
            {oznakaPotrditve}
          </Gumb>
        </>
      }
    >
      {opis && <p className="text-[15px] text-sivo">{opis}</p>}
    </Dialog>
  )
}
