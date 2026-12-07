import { Dog, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSeja } from '@/auth/Seja'
import { polnoIme } from '@/lib/besedila'
import { sporociloNapake } from '@/lib/napake'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { useOdstraniPsa, usePsi, useShraniPsa, type Pes } from '@/podatki/ld'
import { Dialog } from '@/ui/Dialog'
import { GlavaStrani } from '@/ui/Glava'
import { Gumb, GumbIkona } from '@/ui/Gumb'
import { Kartica, Opozorilo, PraznoStanje, SkeletSeznama, Znacka } from '@/ui/Kartica'
import { Stikalo, Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'

export default function Psi() {
  const { ld, jeSkrbnik } = useAktivnaLd()
  const { uporabnik } = useSeja()
  const psi = usePsi(ld?.id)
  const [urejam, nastaviUrejam] = useState<Pes | 'nov' | null>(null)
  const [brisem, nastaviBrisem] = useState<Pes | null>(null)
  const odstrani = useOdstraniPsa(ld?.id ?? '')
  const obvestila = useObvestila()

  if (!ld) return null
  const moji = (psi.data ?? []).filter((p) => p.lastnik_id === uporabnik?.id)
  const drugi = (psi.data ?? []).filter((p) => p.lastnik_id !== uporabnik?.id)

  const vrstica = (p: Pes) => {
    const lahkoUreja = p.lastnik_id === uporabnik?.id || jeSkrbnik
    return (
      <li key={p.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pesek-200 text-sivo">
          <Dog size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{p.ime}</span>
            {p.krvosledec && <Znacka ton="rdeca">Krvosledec</Znacka>}
          </div>
          <div className="truncate text-[13px] text-sivo">
            {[p.pasma, `lastnik ${polnoIme(p.lastnik)}`, p.cip && `čip ${p.cip}`].filter(Boolean).join(' · ')}
          </div>
        </div>
        {lahkoUreja && (
          <>
            <GumbIkona oznaka={`Uredi ${p.ime}`} onClick={() => nastaviUrejam(p)}>
              <Pencil size={17} />
            </GumbIkona>
            <GumbIkona
              oznaka={`Odstrani ${p.ime}`}
              onClick={() => nastaviBrisem(p)}
              className="text-sivo hover:text-jaz"
            >
              <Trash2 size={17} />
            </GumbIkona>
          </>
        )}
      </li>
    )
  }

  return (
    <>
      <GlavaStrani
        naslov="Psi"
        podnaslov="Psi članov za prijavo na lov in za vodnike psov."
        dejanja={
          <Gumb ikona={<Plus size={18} />} onClick={() => nastaviUrejam('nov')}>
            Dodaj psa
          </Gumb>
        }
      />
      {psi.error && <Opozorilo className="mb-4">{sporociloNapake(psi.error)}</Opozorilo>}
      <div className="space-y-5">
        <Kartica>
          <div className="border-b border-rob/60 px-4 py-3 text-[15px] font-bold sm:px-5">Moji psi</div>
          {psi.isLoading ? (
            <SkeletSeznama vrstic={2} />
          ) : moji.length ? (
            <ul className="divide-y divide-rob/60">{moji.map(vrstica)}</ul>
          ) : (
            <PraznoStanje
              ikona={<Dog size={26} />}
              naslov="Še nimaš psov"
              opis="Dodaj psa, da ga lahko izbereš ob prijavi na lov."
              dejanje={
                <Gumb vrsta="sekundarni" ikona={<Plus size={18} />} onClick={() => nastaviUrejam('nov')}>
                  Dodaj psa
                </Gumb>
              }
            />
          )}
        </Kartica>
        {!!drugi.length && (
          <Kartica>
            <div className="border-b border-rob/60 px-4 py-3 text-[15px] font-bold sm:px-5">
              Psi drugih članov
            </div>
            <ul className="divide-y divide-rob/60">{drugi.map(vrstica)}</ul>
          </Kartica>
        )}
      </div>
      {urejam && (
        <UrediPsa ld={ld.id} pes={urejam === 'nov' ? null : urejam} zapri={() => nastaviUrejam(null)} />
      )}
      <Potrditev
        odprt={!!brisem}
        zapri={() => nastaviBrisem(null)}
        naslov={`Odstranim ${brisem?.ime}?`}
        opis="Pes bo odstranjen tudi s prijav na prihodnje love."
        oznakaPotrditve="Odstrani"
        nalaga={odstrani.isPending}
        potrdi={() =>
          brisem &&
          odstrani.mutate(brisem.id, {
            onSuccess: () => {
              obvestila.uspeh(`${brisem.ime} je odstranjen.`)
              nastaviBrisem(null)
            },
            onError: (e) => obvestila.napaka(sporociloNapake(e)),
          })
        }
      />
    </>
  )
}

function UrediPsa({ ld, pes, zapri }: { ld: string; pes: Pes | null; zapri: () => void }) {
  const { uporabnik } = useSeja()
  const [v, nastavi] = useState({
    ime: pes?.ime ?? '',
    pasma: pes?.pasma ?? '',
    cip: pes?.cip ?? '',
    krvosledec: pes?.krvosledec ?? false,
  })
  const shrani = useShraniPsa(ld)
  const obvestila = useObvestila()

  function poslji(e: FormEvent) {
    e.preventDefault()
    shrani.mutate(
      {
        id: pes?.id,
        ime: v.ime.trim(),
        pasma: v.pasma.trim() || null,
        cip: v.cip.trim() || null,
        krvosledec: v.krvosledec,
        ...(pes ? {} : { lastnik_id: uporabnik!.id }),
      },
      {
        onSuccess: () => {
          obvestila.uspeh(pes ? 'Shranjeno.' : `${v.ime.trim()} je dodan.`)
          zapri()
        },
      },
    )
  }

  return (
    <Dialog
      odprt
      zapri={zapri}
      naslov={pes ? `Uredi: ${pes.ime}` : 'Nov pes'}
      noga={
        <>
          <Gumb vrsta="sekundarni" onClick={zapri}>
            Prekliči
          </Gumb>
          <Gumb type="submit" form="obrazec-pes" nalaga={shrani.isPending} disabled={!v.ime.trim()}>
            Shrani
          </Gumb>
        </>
      }
    >
      <form id="obrazec-pes" onSubmit={poslji} className="space-y-4">
        {shrani.error && <Opozorilo>{sporociloNapake(shrani.error)}</Opozorilo>}
        <Vnos oznaka="Ime" value={v.ime} onChange={(e) => nastavi({ ...v, ime: e.target.value })} obvezno />
        <Vnos
          oznaka="Pasma"
          placeholder="npr. bavarski barvar"
          value={v.pasma}
          onChange={(e) => nastavi({ ...v, pasma: e.target.value })}
        />
        <Vnos
          oznaka="Številka čipa"
          inputMode="numeric"
          value={v.cip}
          onChange={(e) => nastavi({ ...v, cip: e.target.value })}
        />
        <Stikalo
          oznaka="Krvosledec"
          opis="Pes je primeren za iskanje obstreljene divjadi."
          izbrano={v.krvosledec}
          ob={(k) => nastavi({ ...v, krvosledec: k })}
        />
      </form>
    </Dialog>
  )
}
