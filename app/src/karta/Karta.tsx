import 'leaflet/dist/leaflet.css'
import { clsx } from 'clsx'
import L from 'leaflet'
import { Layers, LocateFixed, Minus, Plus } from 'lucide-react'
import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { IMENA_PODLAG, MEJE_KARTE, PodlagaKarte, VIR_KARTE, type VrstaPodlage } from './podlaga'
import type { Sloji3D } from './sloji3d'

// three.js je velik: naloži se šele ob prvem preklopu na 3D
const Teren3D = lazy(() => import('./Teren3D'))

const Kontekst = createContext<L.Map | null>(null)
const Kontekst3D = createContext(false)

/** Ali je vklopljen 3D pogled (orodja za risanje se takrat skrijejo). */
export function useJe3D(): boolean {
  return useContext(Kontekst3D)
}

/** Leaflet map za podrejene komponente (sloji, oznake). */
export function useKarta(): L.Map {
  const m = useContext(Kontekst)
  if (!m) throw new Error('useKarta zunaj <Karta>')
  return m
}

const KLJUC_PODLAGE = 'lov.podlaga'
/** Od te povečave naprej so vse oznake polne (dvignjene, s stožci in šibronami). */
const ZOOM_BLIZU = 16

type Lastnosti = {
  className?: string
  children?: ReactNode
  /** Začetni pogled; privzeto celotno območje karte. */
  okvir?: L.LatLngBoundsExpression | null
  /** Odmik kontrol od spodnjega roba (npr. nad spodnjo ploščo). */
  odmikSpodaj?: number
  kontrole?: boolean
  ob?: (map: L.Map) => void
  /** Vsebina za 3D pogled; če je podana, se pokaže gumb »3D«. */
  sloji3d?: Sloji3D
  /** Klik na pin v 3D (id točke). */
  ob3d?: (id: string) => void
}

export function Karta({
  className,
  children,
  okvir,
  odmikSpodaj = 0,
  kontrole = true,
  ob,
  sloji3d,
  ob3d,
}: Lastnosti) {
  const vsebnik = useRef<HTMLDivElement>(null)
  const [map, nastaviMap] = useState<L.Map | null>(null)
  const podlaga = useRef<PodlagaKarte | null>(null)
  const [izbrana, nastaviIzbrano] = useState<VrstaPodlage>(
    () => (localStorage.getItem(KLJUC_PODLAGE) as VrstaPodlage | null) ?? 'vegetacija',
  )
  const [plastnice, nastaviPlastnice] = useState(false)
  const [meni, nastaviMeni] = useState(false)
  const [lociram, nastaviLociranje] = useState(false)
  const [pogled3d, nastaviPogled3d] = useState(false)

  useEffect(() => {
    if (!vsebnik.current) return
    const m = L.map(vsebnik.current, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 12,
      maxZoom: 21,
      maxBounds: MEJE_KARTE.pad(0.25),
      maxBoundsViscosity: 0.8,
      zoomSnap: 0.25,
    })
    m.fitBounds(okvir ? L.latLngBounds(okvir as L.LatLngBoundsLiteral) : MEJE_KARTE, { padding: [24, 24] })
    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(m)
    // v oddaljenem pogledu so tuja stojišča ploska in brez stožcev (index.css, .karta-dalec)
    const dalec = () => m.getContainer().classList.toggle('karta-dalec', m.getZoom() < ZOOM_BLIZU)
    m.on('zoomend', dalec)
    dalec()
    podlaga.current = new PodlagaKarte(m, izbrana, plastnice)
    nastaviMap(m)
    ob?.(m)
    const opazovalec = new ResizeObserver(() => m.invalidateSize())
    opazovalec.observe(vsebnik.current)
    return () => {
      opazovalec.disconnect()
      podlaga.current?.odstrani()
      m.remove()
    }
    // karta se ustvari enkrat; okvir in podlaga se spreminjata prek ločenih učinkov
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    podlaga.current?.nastavi(izbrana, plastnice)
    localStorage.setItem(KLJUC_PODLAGE, izbrana)
  }, [izbrana, plastnice])

  function lociraj() {
    if (!map || !navigator.geolocation) return
    nastaviLociranje(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        nastaviLociranje(false)
        map.flyTo([p.coords.latitude, p.coords.longitude], Math.max(map.getZoom(), 17), { duration: 0.6 })
      },
      () => nastaviLociranje(false),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className={clsx('relative isolate overflow-hidden bg-[#2b2f2c]', className)}>
      <div
        ref={vsebnik}
        className={clsx('absolute inset-0', pogled3d && '[&_.leaflet-control-container]:hidden')}
      />
      {/* vinjeta: rahlo zatemnjeni robovi dajo karti globino in oznakam prednost */}
      {!pogled3d && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[800] shadow-[inset_0_0_70px_rgba(0,0,0,0.32)]"
        />
      )}
      {map && (
        <Kontekst.Provider value={map}>
          <Kontekst3D.Provider value={pogled3d}>{children}</Kontekst3D.Provider>
        </Kontekst.Provider>
      )}
      {pogled3d && sloji3d && (
        <Suspense
          fallback={
            <div className="absolute inset-0 z-[950] grid place-items-center bg-[#dfe8ee] text-sm font-semibold text-sivo">
              Nalagam 3D …
            </div>
          }
        >
          <Teren3D sloji={sloji3d} podlaga={izbrana} odmikSpodaj={odmikSpodaj} ob={ob3d} />
        </Suspense>
      )}
      {kontrole && map && (
        <>
          <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-2">
            {sloji3d && (
              <div
                className="flex rounded-xl bg-white p-1 shadow-senca"
                role="radiogroup"
                aria-label="Pogled"
              >
                {(['2D', '3D'] as const).map((v) => {
                  const aktiven = (v === '3D') === pogled3d
                  return (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={aktiven}
                      onClick={() => nastaviPogled3d(v === '3D')}
                      className={clsx(
                        'h-8 min-w-[40px] rounded-lg px-2 text-[13px] font-extrabold',
                        aktiven ? 'bg-besedilo text-white' : 'text-sivo',
                      )}
                    >
                      {v}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => nastaviMeni((m) => !m)}
                aria-expanded={meni}
                aria-label="Podlaga karte"
                className="flex h-10 items-center gap-2 rounded-xl bg-white px-3 text-[13px] font-bold shadow-senca"
              >
                <Layers size={17} />
                {IMENA_PODLAG[izbrana]}
              </button>
              {meni && (
                <div className="absolute right-0 top-12 w-48 animate-vstop rounded-xl bg-white p-1.5 shadow-senca">
                  {(Object.keys(IMENA_PODLAG) as VrstaPodlage[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        nastaviIzbrano(p)
                        nastaviMeni(false)
                      }}
                      className={clsx(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold',
                        p === izbrana ? 'bg-besedilo text-white' : 'hover:bg-pesek-100',
                      )}
                    >
                      <img
                        src={`/karta/pregled_${p}.jpg`}
                        alt=""
                        className="h-7 w-7 rounded-md object-cover"
                      />
                      {IMENA_PODLAG[p]}
                    </button>
                  ))}
                  <label className="mt-1 flex cursor-pointer items-center justify-between border-t border-rob/60 px-2.5 pb-1 pt-2.5 text-sm font-semibold">
                    Plastnice
                    <input
                      type="checkbox"
                      checked={plastnice}
                      onChange={(e) => nastaviPlastnice(e.target.checked)}
                      className="h-4 w-4 accent-[#7a3d10]"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
          <div
            className={clsx('absolute right-3 z-[1000] flex-col gap-2', pogled3d ? 'hidden' : 'flex')}
            style={{ bottom: `calc(${odmikSpodaj + 16}px + env(safe-area-inset-bottom))` }}
          >
            <button
              type="button"
              aria-label="Moja lokacija"
              onClick={lociraj}
              className={clsx(
                'grid h-11 w-11 place-items-center rounded-xl bg-white shadow-senca',
                lociram && 'text-pot',
              )}
            >
              <LocateFixed size={19} className={clsx(lociram && 'animate-pulse')} />
            </button>
            <div className="hidden flex-col overflow-hidden rounded-xl bg-white shadow-senca sm:flex">
              <button
                type="button"
                aria-label="Približaj"
                onClick={() => map.zoomIn()}
                className="grid h-10 w-11 place-items-center hover:bg-pesek-100"
              >
                <Plus size={18} />
              </button>
              <button
                type="button"
                aria-label="Oddalji"
                onClick={() => map.zoomOut()}
                className="grid h-10 w-11 place-items-center border-t border-rob/60 hover:bg-pesek-100"
              >
                <Minus size={18} />
              </button>
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-1 right-16 z-[900] text-[10px] text-white/80 [text-shadow:0_0_3px_#000]">
            {VIR_KARTE}
          </div>
        </>
      )}
    </div>
  )
}
