import { BookCheck, CircleSlash, MapPin, Navigation, Pencil, Send, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { oblikujCas, oblikujUro } from '@/lib/besedila'
import { povezavaNavigacije } from '@/lib/geo'
import { sporociloNapake } from '@/lib/napake'
import { latLngTocke } from '@/karta/sloji'
import {
  povezavaZaGoste,
  prestej,
  useIzbrisiLov,
  usePotrdiPravila,
  useUrediLov,
  useZamenjajZetonGostje,
  useZetoniLova,
} from '@/podatki/lov'
import { DeliPovezavo, QrKoda } from '@/ui/Deli'
import { Dialog } from '@/ui/Dialog'
import { Gumb } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Opozorilo } from '@/ui/Kartica'
import { useObvestila } from '@/ui/Obvestila'
import { Potrditev } from '@/ui/Potrditev'
import { useLovKontekst } from './Lov'
import { MojaPrijava } from './MojaPrijava'
import { MojeStojisce } from './MojeStojisce'
import { BrezSignala } from './BrezSignala'
import { ObrazecLova } from './ObrazecLova'

export default function Pregled() {
  const { lov, udelezba, moja, jeVodstvoLova, pogoni } = useLovKontekst()
  const st = prestej(udelezba)

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        {jeVodstvoLova && <DejanjaVodje />}
        <MojeStojisce />
        {(lov.stanje === 'objavljen' || lov.stanje === 'v_teku') && <BrezSignala />}
        <MojaPrijava />
        <Pravila />
        {lov.opomba && (
          <Kartica className="p-4 sm:p-5">
            <div className="mb-1 text-sm font-bold">Opomba vodje</div>
            <p className="whitespace-pre-line text-[15px]">{lov.opomba}</p>
          </Kartica>
        )}
      </div>
      <div className="space-y-5">
        <Kartica>
          <KarticaGlava naslov="Zbor" />
          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <MapPin size={20} className="mt-0.5 shrink-0 text-zbir" />
              <div>
                <div className="font-semibold">
                  {lov.zbor_cas ? `Ob ${oblikujUro(lov.zbor_cas)}` : 'Ura ni določena'}
                </div>
                <div className="text-sm text-sivo">{lov.zbor_opis || 'Kraj zbora na karti.'}</div>
              </div>
            </div>
            {lov.zbor_kraj && (
              <a
                href={povezavaNavigacije(latLngTocke(lov.zbor_kraj))}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zbir font-semibold text-white hover:bg-gozd-700"
              >
                <Navigation size={18} /> Navigacija do zbora
              </a>
            )}
          </div>
        </Kartica>
        <Kartica>
          <KarticaGlava
            naslov="Prijavljeni"
            opis={lov.max_mest ? `${st.pride} od ${lov.max_mest} mest` : undefined}
          />
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-b-2xl bg-rob/60">
            {[
              ['Strelci', st.strelci],
              ['Gonjači', st.gonjaci],
              ['Vodniki psov', st.vodnikiPsov],
              ['Psi', st.psi],
              ['Gostje', st.gostje],
              ['Pogoni', pogoni.length],
            ].map(([k, v]) => (
              <div key={k} className="bg-white px-4 py-3">
                <dt className="text-[13px] text-sivo">{k}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {jeVodstvoLova && (st.morda > 0 || st.brezOdgovora > 0) && (
            <p className="border-t border-rob/60 px-4 py-3 text-[13px] text-sivo">
              {st.brezOdgovora} brez odgovora · {st.morda} morda · {st.nePride} ne pride
            </p>
          )}
        </Kartica>
        {jeVodstvoLova && <PovezavaZaGoste />}
        {!moja && !jeVodstvoLova && <Opozorilo ton="modra">Na ta lov nisi povabljen.</Opozorilo>}
      </div>
    </div>
  )
}

function Pravila() {
  const { lov, moja } = useLovKontekst()
  const potrdi = usePotrdiPravila(lov.id)
  const obvestila = useObvestila()
  if (!lov.pravila) return null
  return (
    <Kartica>
      <KarticaGlava
        naslov="Pravila lova"
        dejanje={
          moja?.pravila_potrjena_ob && (
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-gozd-700">
              <BookCheck size={16} /> Prebrano ob {oblikujCas(moja.pravila_potrjena_ob)}
            </span>
          )
        }
      />
      <ol className="space-y-2.5 p-4 text-[15px] sm:p-5">
        {lov.pravila
          .split('\n')
          .map((v) => v.replace(/^[•\-\d.)\s]+/, '').trim())
          .filter(Boolean)
          .map((v, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pesek-200 text-xs font-bold">
                {i + 1}
              </span>
              <span>{v}</span>
            </li>
          ))}
      </ol>
      {moja && !moja.pravila_potrjena_ob && moja.odgovor !== 'ne_pridem' && (
        <div className="border-t border-rob/60 p-4 sm:px-5">
          <Gumb
            vrsta="zeleni"
            polna
            ikona={<BookCheck size={18} />}
            nalaga={potrdi.isPending}
            onClick={() =>
              potrdi.mutate(undefined, {
                onSuccess: () => obvestila.uspeh('Potrjeno.'),
                onError: (e) => obvestila.napaka(sporociloNapake(e)),
              })
            }
          >
            Prebral sem pravila
          </Gumb>
        </div>
      )}
    </Kartica>
  )
}

function PovezavaZaGoste() {
  const { lov } = useLovKontekst()
  const [qr, nastaviQr] = useState(false)
  const [zamenjam, nastaviZamenjam] = useState(false)
  const zetoni = useZetoniLova(lov.id, true)
  const zamenjaj = useZamenjajZetonGostje(lov.id)
  const obvestila = useObvestila()
  if (!zetoni.data) return null
  const povezava = povezavaZaGoste(zetoni.data.zeton_gostje)
  return (
    <Kartica>
      <KarticaGlava
        naslov="Gostje in gonjači brez računa"
        opis="Odprejo povezavo ali skenirajo QR in vpišejo ime. Kdor izbere vlogo z orožjem, gre v žreb šele, ko ga potrdiš."
      />
      <div className="space-y-3 p-4 sm:p-5">
        <DeliPovezavo povezava={povezava} naslov={lov.naziv} besedilo={`Pridruži se lovu ${lov.naziv}:`} />
        <Gumb vrsta="duh" polna onClick={() => nastaviQr(true)}>
          Pokaži QR kodo
        </Gumb>
        <Gumb vrsta="duh" polna onClick={() => nastaviZamenjam(true)}>
          Nova povezava
        </Gumb>
      </div>
      <Dialog
        odprt={qr}
        zapri={() => nastaviQr(false)}
        naslov="Pridruži se lovu"
        opis={lov.naziv}
        sirina="sm"
      >
        <div className="flex justify-center pb-2">
          <QrKoda vsebina={povezava} velikost={260} oznaka="QR koda za goste" />
        </div>
      </Dialog>
      <Potrditev
        odprt={zamenjam}
        zapri={() => nastaviZamenjam(false)}
        naslov="Nova povezava za goste?"
        opis="Stara povezava in QR koda prenehata delovati. Kdor se je že pridružil, ostane prijavljen."
        oznakaPotrditve="Ustvari novo"
        nalaga={zamenjaj.isPending}
        potrdi={() =>
          zamenjaj.mutate(undefined, {
            onSuccess: () => {
              nastaviZamenjam(false)
              obvestila.uspeh('Nova povezava je pripravljena.')
            },
            onError: (e) => obvestila.napaka(sporociloNapake(e)),
          })
        }
      />
    </Kartica>
  )
}

function DejanjaVodje() {
  const { lov, pogoni, udelezba } = useLovKontekst()
  const uredi = useUrediLov(lov.id, lov.ld_id)
  const izbrisi = useIzbrisiLov(lov.ld_id)
  const obvestila = useObvestila()
  const navigiraj = useNavigate()
  const [urejam, nastaviUrejam] = useState(false)
  const [potrdi, nastaviPotrdi] = useState<'objavi' | 'odpovej' | 'izbrisi' | null>(null)

  const manjka = [
    !pogoni.length && 'vsaj en pogon',
    pogoni.some((p) => !p.stojisca.length) && 'stojišča v vseh pogonih',
    udelezba.length < 2 && 'povabljene udeležence',
  ].filter(Boolean) as string[]

  const spremeniStanje = (stanje: 'objavljen' | 'odpovedan', sporocilo: string) =>
    uredi.mutate(
      { stanje },
      {
        onSuccess: () => {
          obvestila.uspeh(sporocilo)
          nastaviPotrdi(null)
        },
        onError: (e) => obvestila.napaka(sporociloNapake(e)),
      },
    )

  return (
    <Kartica className="p-4 sm:p-5">
      {lov.stanje === 'osnutek' && (
        <div className="mb-4">
          <div className="font-bold">Lov je osnutek</div>
          <p className="text-sm text-sivo">
            Udeleženci ga vidijo, a se ne morejo prijaviti.{' '}
            {manjka.length ? `Pred objavo dodaj ${manjka.join(', ')}.` : 'Vse je pripravljeno za objavo.'}
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {lov.stanje === 'osnutek' && (
          <Gumb vrsta="zeleni" ikona={<Send size={17} />} onClick={() => nastaviPotrdi('objavi')}>
            Objavi in odpri prijave
          </Gumb>
        )}
        {lov.stanje !== 'koncan' && (
          <Gumb vrsta="sekundarni" ikona={<Pencil size={17} />} onClick={() => nastaviUrejam(true)}>
            Uredi lov
          </Gumb>
        )}
        {lov.stanje === 'objavljen' && (
          <Gumb
            vrsta="duh"
            ikona={<Users size={17} />}
            onClick={() => navigiraj(`/lov/${lov.id}/udelezenci`)}
          >
            Povabi
          </Gumb>
        )}
        {(lov.stanje === 'objavljen' || lov.stanje === 'v_teku') && (
          <Gumb vrsta="nevarni" ikona={<CircleSlash size={17} />} onClick={() => nastaviPotrdi('odpovej')}>
            Odpovej
          </Gumb>
        )}
        {lov.stanje === 'osnutek' && (
          <Gumb vrsta="nevarni" ikona={<Trash2 size={17} />} onClick={() => nastaviPotrdi('izbrisi')}>
            Izbriši
          </Gumb>
        )}
      </div>
      <Dialog odprt={urejam} zapri={() => nastaviUrejam(false)} naslov="Uredi lov" sirina="lg">
        <ObrazecLova
          ld={lov.ld_id}
          lov={lov}
          nalaga={uredi.isPending}
          oznakaGumba="Shrani"
          shrani={(v) =>
            uredi.mutate(v, {
              onSuccess: () => {
                obvestila.uspeh('Lov je shranjen.')
                nastaviUrejam(false)
              },
              onError: (e) => obvestila.napaka(sporociloNapake(e)),
            })
          }
        />
      </Dialog>
      <Potrditev
        odprt={potrdi === 'objavi'}
        zapri={() => nastaviPotrdi(null)}
        naslov="Objavim lov?"
        opis={
          manjka.length
            ? `Še manjka: ${manjka.join(', ')}. Lahko jih dodaš tudi po objavi.`
            : 'Povabljeni se bodo lahko prijavili.'
        }
        oznakaPotrditve="Objavi"
        nevarno={false}
        nalaga={uredi.isPending}
        potrdi={() => spremeniStanje('objavljen', 'Lov je objavljen.')}
      />
      <Potrditev
        odprt={potrdi === 'odpovej'}
        zapri={() => nastaviPotrdi(null)}
        naslov="Odpovem lov?"
        opis="Prijave se zaprejo. Udeležencem sporoči odpoved tudi po telefonu."
        oznakaPotrditve="Odpovej lov"
        nalaga={uredi.isPending}
        potrdi={() => spremeniStanje('odpovedan', 'Lov je odpovedan.')}
      />
      <Potrditev
        odprt={potrdi === 'izbrisi'}
        zapri={() => nastaviPotrdi(null)}
        naslov="Izbrišem osnutek?"
        opis="Izbrišejo se tudi pogoni in povabila. Tega ni mogoče razveljaviti."
        oznakaPotrditve="Izbriši"
        nalaga={izbrisi.isPending}
        potrdi={() =>
          izbrisi.mutate(lov.id, {
            onSuccess: () => {
              obvestila.uspeh('Osnutek je izbrisan.')
              navigiraj('/lovi', { replace: true })
            },
            onError: (e) => obvestila.napaka(sporociloNapake(e)),
          })
        }
      />
    </Kartica>
  )
}
