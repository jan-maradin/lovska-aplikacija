import { MapPin } from 'lucide-react'
import { lazy, Suspense, useMemo, useState, type FormEvent } from 'react'
import { polnoIme, TIP_TOCKE } from '@/lib/besedila'
import type { TablesInsert } from '@/lib/database.types'
import { razdalja, tockaEwkt, type LatLng } from '@/lib/geo'
import { latLngTocke } from '@/karta/sloji'
import { useClani } from '@/podatki/ld'
import type { Lov } from '@/podatki/lov'
import { useLovisca, useTocke } from '@/podatki/lovisce'
import { Gumb } from '@/ui/Gumb'
import { Kartica, KarticaGlava } from '@/ui/Kartica'
import { Besedilo, Izbira, Stikalo, Vnos } from '@/ui/Polja'
import { PREDLOGA_PRAVIL } from './pravila'

const IzbiraTockeNaKarti = lazy(() =>
  import('./IzbiraTockeNaKarti').then((m) => ({ default: m.IzbiraTockeNaKarti })),
)

export type PodatkiLova = Omit<TablesInsert<'lov'>, 'ld_id'>

/** Obrazec za nov lov in urejanje lova. */
export function ObrazecLova({
  ld,
  lov,
  shrani,
  nalaga,
  oznakaGumba,
}: {
  ld: string
  lov?: Lov
  shrani: (v: PodatkiLova) => void
  nalaga: boolean
  oznakaGumba: string
}) {
  const lovisca = useLovisca(ld)
  const clani = useClani(ld)
  const [v, nastavi] = useState({
    naziv: lov?.naziv ?? '',
    datum: lov?.datum ?? '',
    zbor_cas: lov?.zbor_cas?.slice(0, 5) ?? '07:30',
    zbor_opis: lov?.zbor_opis ?? '',
    opomba: lov?.opomba ?? '',
    pravila: lov?.pravila ?? PREDLOGA_PRAVIL,
    max_mest: lov?.max_mest ? String(lov.max_mest) : '',
    rok_prijave: lov?.rok_prijave ? lov.rok_prijave.slice(0, 16) : '',
    divji_prasic: lov?.divji_prasic ?? true,
    namestnik_id: lov?.namestnik_id ?? '',
    lovisce_id: lov?.lovisce_id ?? '',
  })
  const [zbor, nastaviZbor] = useState<LatLng | null>(lov?.zbor_kraj ? latLngTocke(lov.zbor_kraj) : null)
  const [izbiraZbora, nastaviIzbiroZbora] = useState(false)
  const lovisce = v.lovisce_id || lovisca.data?.[0]?.id || ''
  const tocke = useTocke(lovisce || undefined)
  const zbirna = useMemo(
    () => (tocke.data ?? []).filter((t) => t.tip === 'zbiralisce' || t.tip === 'parkirisce'),
    [tocke.data],
  )
  const zborTocka = zbor ? zbirna.find((t) => razdalja(latLngTocke(t.polozaj), zbor) < 5) : undefined
  const sprememba = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    nastavi({ ...v, [k]: e.target.value })

  function poslji(e: FormEvent) {
    e.preventDefault()
    shrani({
      naziv: v.naziv.trim(),
      datum: v.datum,
      zbor_cas: v.zbor_cas || null,
      zbor_opis: v.zbor_opis.trim() || null,
      opomba: v.opomba.trim() || null,
      pravila: v.pravila.trim() || null,
      max_mest: v.max_mest ? Number(v.max_mest) : null,
      rok_prijave: v.rok_prijave ? new Date(v.rok_prijave).toISOString() : null,
      divji_prasic: v.divji_prasic,
      namestnik_id: v.namestnik_id || null,
      lovisce_id: lovisce,
      zbor_kraj: zbor ? tockaEwkt(zbor[0], zbor[1]) : null,
    })
  }

  return (
    <form onSubmit={poslji} className="space-y-5">
      <Kartica>
        <KarticaGlava naslov="Osnovno" />
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Vnos
            className="sm:col-span-2"
            oznaka="Naziv"
            placeholder="Skupni lov na divjega prašiča"
            value={v.naziv}
            onChange={sprememba('naziv')}
            obvezno
          />
          <Vnos oznaka="Datum" type="date" value={v.datum} onChange={sprememba('datum')} obvezno />
          <Vnos oznaka="Ura zbora" type="time" value={v.zbor_cas} onChange={sprememba('zbor_cas')} />
          {(lovisca.data?.length ?? 0) > 1 && (
            <Izbira oznaka="Lovišče" value={lovisce} onChange={sprememba('lovisce_id')}>
              {lovisca.data!.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.ime}
                </option>
              ))}
            </Izbira>
          )}
          <Izbira oznaka="Namestnik vodje" value={v.namestnik_id} onChange={sprememba('namestnik_id')}>
            <option value="">Brez namestnika</option>
            {(clani.data ?? []).map((c) => (
              <option key={c.profil_id} value={c.profil_id}>
                {polnoIme(c.profil)}
              </option>
            ))}
          </Izbira>
        </div>
      </Kartica>

      <Kartica>
        <KarticaGlava naslov="Zbor" opis="Udeleženci dobijo povezavo za navigacijo z avtom." />
        <div className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            {zbirna.map((t) => {
              const p = latLngTocke(t.polozaj)
              const izbran = zborTocka?.id === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => nastaviZbor(p)}
                  aria-pressed={izbran}
                  className={`flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${
                    izbran
                      ? 'border-gozd-600 bg-gozd-50 text-gozd-800'
                      : 'border-rob bg-white hover:bg-pesek-50'
                  }`}
                >
                  <MapPin size={16} />
                  {t.ime || `${TIP_TOCKE[t.tip]} ${t.stevilka ?? ''}`}
                </button>
              )
            })}
            <Gumb
              vrsta="sekundarni"
              velikost="md"
              ikona={<MapPin size={16} />}
              onClick={() => nastaviIzbiroZbora(true)}
              className="!h-10"
            >
              {zbor && !zborTocka ? 'Kraj izbran na karti' : 'Izberi na karti'}
            </Gumb>
          </div>
          <Vnos
            oznaka="Opis kraja"
            placeholder="Parkiranje ob gozdni cesti, malica po lovu v koči"
            value={v.zbor_opis}
            onChange={sprememba('zbor_opis')}
          />
        </div>
      </Kartica>

      <Kartica>
        <KarticaGlava naslov="Prijave" />
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Vnos
            oznaka="Največ udeležencev"
            type="number"
            min={1}
            inputMode="numeric"
            placeholder="Brez omejitve"
            value={v.max_mest}
            onChange={sprememba('max_mest')}
          />
          <Vnos
            oznaka="Rok za prijavo"
            type="datetime-local"
            value={v.rok_prijave}
            onChange={sprememba('rok_prijave')}
          />
          <div className="sm:col-span-2">
            <Stikalo
              oznaka="Lov na divjega prašiča"
              opis="Na kontrolnem seznamu vodje se doda razkuževanje (načrt ravnanja MKGP)."
              izbrano={v.divji_prasic}
              ob={(d) => nastavi({ ...v, divji_prasic: d })}
            />
          </div>
        </div>
      </Kartica>

      <Kartica>
        <KarticaGlava naslov="Pravila in navodila" opis="Udeleženci jih preberejo in potrdijo pred lovom." />
        <div className="space-y-4 p-4 sm:p-5">
          <Besedilo oznaka="Pravila lova" rows={8} value={v.pravila} onChange={sprememba('pravila')} />
          <Besedilo oznaka="Opomba za udeležence" rows={2} value={v.opomba} onChange={sprememba('opomba')} />
        </div>
      </Kartica>

      <div className="flex justify-end">
        <Gumb type="submit" velikost="lg" nalaga={nalaga} disabled={!v.naziv.trim() || !v.datum || !lovisce}>
          {oznakaGumba}
        </Gumb>
      </div>

      {izbiraZbora && (
        <Suspense fallback={null}>
          <IzbiraTockeNaKarti
            odprt
            zapri={() => nastaviIzbiroZbora(false)}
            izbrano={zbor}
            tocke={tocke.data ?? []}
            meja={lovisca.data?.find((l) => l.id === lovisce)?.meja ?? null}
            naslov="Kraj zbora"
            potrdi={(p) => {
              nastaviZbor(p)
              nastaviIzbiroZbora(false)
            }}
          />
        </Suspense>
      )}
    </form>
  )
}
