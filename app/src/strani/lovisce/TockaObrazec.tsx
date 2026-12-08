import { Camera, Navigation, Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { TIP_TOCKE } from '@/lib/besedila'
import type { Enums } from '@/lib/database.types'
import { povezavaNavigacije, tockaEwkt, type LatLng } from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { zmanjsajSliko } from '@/lib/slike'
import { latLngTocke } from '@/karta/sloji'
import {
  naloziFotografijo,
  useFotografija,
  useOdstraniTocko,
  useShraniTocko,
  type StalnaTocka,
} from '@/podatki/lovisce'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo } from '@/ui/Kartica'
import { Besedilo, Izbira, Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'

const TIPI = Object.keys(TIP_TOCKE) as Enums<'tip_tocke'>[]

export function oznakaTocke(t: Pick<StalnaTocka, 'stevilka' | 'ime' | 'tip'>): string {
  return t.stevilka || t.ime || TIP_TOCKE[t.tip]
}

/** Pregled stalne točke (vsi) in urejanje (vodstvo LD). Nova točka: `tocka` je null, `polozaj` je klik na karti. */
export function TockaObrazec({
  ld,
  lovisce,
  tocka,
  polozaj,
  lahkoUreja,
  zapri,
}: {
  ld: string
  lovisce: string
  tocka: StalnaTocka | null
  polozaj: LatLng | null
  lahkoUreja: boolean
  zapri: () => void
}) {
  const [urejanje, nastaviUrejanje] = useState(!tocka)
  const [v, nastavi] = useState({
    tip: tocka?.tip ?? ('stojisce' as Enums<'tip_tocke'>),
    stevilka: tocka?.stevilka ?? '',
    ime: tocka?.ime ?? '',
    opomba: tocka?.opomba ?? '',
  })
  const [slika, nastaviSliko] = useState<File | null>(null)
  const [nalagam, nastaviNalaganje] = useState(false)
  const [brisem, nastaviBrisem] = useState(false)
  const izbiraSlike = useRef<HTMLInputElement>(null)
  const shrani = useShraniTocko(lovisce)
  const odstrani = useOdstraniTocko(lovisce)
  const foto = useFotografija(tocka?.foto_pot)
  const obvestila = useObvestila()
  const kje = tocka ? latLngTocke(tocka.polozaj) : polozaj

  async function poslji(e: FormEvent) {
    e.preventDefault()
    if (!v.stevilka.trim() && !v.ime.trim()) return obvestila.napaka('Vpiši številko ali ime točke.')
    nastaviNalaganje(true)
    try {
      const id = await shrani.mutateAsync({
        id: tocka?.id,
        tip: v.tip,
        stevilka: v.stevilka.trim() || null,
        ime: v.ime.trim() || null,
        opomba: v.opomba.trim() || null,
        ...(tocka ? {} : { polozaj: tockaEwkt(kje![0], kje![1]) }),
      })
      if (slika) {
        const pot = await naloziFotografijo(ld, id, await zmanjsajSliko(slika))
        await shrani.mutateAsync({ id, foto_pot: pot })
      }
      obvestila.uspeh(tocka ? 'Točka je shranjena.' : `${TIP_TOCKE[v.tip]} je dodano.`)
      zapri()
    } catch (napaka) {
      obvestila.napaka(sporociloNapake(napaka))
    } finally {
      nastaviNalaganje(false)
    }
  }

  const naslov = tocka ? `${TIP_TOCKE[tocka.tip]} ${oznakaTocke(tocka)}` : 'Nova točka'

  if (!urejanje && tocka)
    return (
      <Dialog
        odprt
        zapri={zapri}
        naslov={naslov}
        opis={tocka.ime && tocka.stevilka ? tocka.ime : undefined}
        noga={
          <>
            {kje && (
              <a
                href={povezavaNavigacije(kje)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rob bg-white px-4 text-[15px] font-semibold hover:bg-pesek-50 sm:mr-auto"
              >
                <Navigation size={17} /> Navigacija z avtom
              </a>
            )}
            {lahkoUreja && <Gumb onClick={() => nastaviUrejanje(true)}>Uredi</Gumb>}
          </>
        }
      >
        <div className="space-y-4">
          {tocka.foto_pot &&
            (foto.data ? (
              <img
                src={foto.data}
                alt={`Fotografija: ${naslov}`}
                className="max-h-72 w-full rounded-xl object-cover"
              />
            ) : (
              <div className="h-48 animate-pulse rounded-xl bg-pesek-200" />
            ))}
          {tocka.opomba ? (
            <p className="whitespace-pre-line text-[15px]">{tocka.opomba}</p>
          ) : (
            <p className="text-sm text-sivo">Brez opombe.</p>
          )}
          {kje && (
            <p className="text-[13px] tabular-nums text-sivo">
              {kje[0].toFixed(5)}° S, {kje[1].toFixed(5)}° V
            </p>
          )}
        </div>
      </Dialog>
    )

  return (
    <>
      <Dialog
        odprt={!brisem}
        zapri={zapri}
        naslov={naslov}
        noga={
          <>
            {tocka && (
              <Gumb
                vrsta="nevarni"
                ikona={<Trash2 size={17} />}
                onClick={() => nastaviBrisem(true)}
                className="sm:mr-auto"
              >
                Odstrani
              </Gumb>
            )}
            <Gumb vrsta="sekundarni" onClick={tocka ? () => nastaviUrejanje(false) : zapri}>
              Prekliči
            </Gumb>
            <Gumb type="submit" form="obrazec-tocka" nalaga={nalagam}>
              Shrani
            </Gumb>
          </>
        }
      >
        <form id="obrazec-tocka" onSubmit={poslji} className="space-y-4">
          {shrani.error && <Opozorilo>{sporociloNapake(shrani.error)}</Opozorilo>}
          <div className="grid grid-cols-2 gap-3">
            <Izbira
              oznaka="Vrsta"
              value={v.tip}
              onChange={(e) => nastavi({ ...v, tip: e.target.value as Enums<'tip_tocke'> })}
            >
              {TIPI.map((t) => (
                <option key={t} value={t}>
                  {TIP_TOCKE[t]}
                </option>
              ))}
            </Izbira>
            <Vnos
              oznaka="Številka"
              inputMode="numeric"
              placeholder="12"
              value={v.stevilka}
              onChange={(e) => nastavi({ ...v, stevilka: e.target.value })}
            />
          </div>
          <Vnos
            oznaka="Ime"
            placeholder="npr. Pri bukvi"
            value={v.ime}
            onChange={(e) => nastavi({ ...v, ime: e.target.value })}
          />
          <Besedilo
            oznaka="Opomba"
            rows={3}
            placeholder="Dostop, smer streljanja, posebnosti"
            value={v.opomba}
            onChange={(e) => nastavi({ ...v, opomba: e.target.value })}
          />
          <div>
            <input
              ref={izbiraSlike}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => nastaviSliko(e.target.files?.[0] ?? null)}
            />
            <Gumb
              vrsta="sekundarni"
              ikona={<Camera size={18} />}
              onClick={() => izbiraSlike.current?.click()}
            >
              {slika ? slika.name : tocka?.foto_pot ? 'Zamenjaj fotografijo' : 'Dodaj fotografijo'}
            </Gumb>
          </div>
        </form>
      </Dialog>
      <Potrditev
        odprt={brisem}
        zapri={() => nastaviBrisem(false)}
        naslov={`Odstranim ${naslov.toLowerCase()}?`}
        opis="Točka ostane v preteklih lovih, iz lovišča pa izgine."
        oznakaPotrditve="Odstrani"
        nalaga={odstrani.isPending}
        potrdi={() =>
          tocka &&
          odstrani.mutate(tocka.id, {
            onSuccess: () => {
              obvestila.uspeh('Točka je odstranjena.')
              zapri()
            },
            onError: (e) => {
              nastaviBrisem(false)
              obvestila.napaka(sporociloNapake(e))
            },
          })
        }
      />
    </>
  )
}
