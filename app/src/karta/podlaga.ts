// Podlage karte iz LiDAR (prenos iz demo/index.html):
//  * pregled celotnega območja (~2 m) je vedno naložen,
//  * podrobni listi 1×1 km (~0,5 m) se naložijo pri približanju in le vidni,
//  * vektorske plastnice po listih, ortofoto 0,16 m pri največji povečavi.
import L from 'leaflet'
import { KARTA, ORTO16 } from 'virtual:karta'

export type VrstaPodlage = 'vegetacija' | 'relief' | 'ortofoto'
export const IMENA_PODLAG: Record<VrstaPodlage, string> = {
  vegetacija: 'Gozd',
  relief: 'Relief',
  ortofoto: 'Ortofoto',
}
export const MEJE_KARTE = L.latLngBounds(KARTA.meje)
export const VIR_KARTE = KARTA.vir

const ZOOM_KOSI = 16
const ZOOM_ORTO16 = 18
const ZOOM_OZNAKE = 17

const pot = (sloj: string, id?: string) =>
  `/karta/${id ? `${sloj}_${id}` : `pregled_${sloj}`}.${sloj === 'plastnice' ? 'png' : 'jpg'}`

type StanjePlastnic = 'nalagam' | 'napaka' | { crte: L.LayerGroup; oznake: L.LayerGroup }

export class PodlagaKarte {
  private readonly map: L.Map
  private podlaga: VrstaPodlage
  private plastnice: boolean
  private readonly pregled: L.ImageOverlay
  private readonly kosi = KARTA.kosi.map((k) => ({
    ...k,
    okvir: L.latLngBounds(k.meje),
    sloj: null as L.ImageOverlay | null,
  }))
  private readonly orto16 = ORTO16.map((k) => ({
    ...k,
    okvir: L.latLngBounds(k.meje),
    sloj: null as L.ImageOverlay | null,
  }))
  private readonly stanjePlastnic: Record<string, StanjePlastnic> = {}
  private readonly platno: L.Canvas
  private readonly posodobi = () => this.posodobiKose()

  constructor(map: L.Map, podlaga: VrstaPodlage = 'vegetacija', plastnice = false) {
    this.map = map
    this.podlaga = podlaga
    this.plastnice = plastnice
    map.createPane('podlaga').style.zIndex = '200'
    map.createPane('podlaga16').style.zIndex = '205'
    map.createPane('plastnice').style.zIndex = '260'
    this.platno = L.canvas({ pane: 'plastnice', padding: 0.3, tolerance: 4 })
    this.pregled = L.imageOverlay(pot(podlaga), MEJE_KARTE, { pane: 'podlaga', interactive: false }).addTo(
      map,
    )
    map.on('moveend zoomend', this.posodobi)
    this.posodobiKose()
  }

  nastavi(podlaga: VrstaPodlage, plastnice: boolean): void {
    this.podlaga = podlaga
    this.plastnice = plastnice
    this.posodobiKose()
  }

  odstrani(): void {
    this.map.off('moveend zoomend', this.posodobi)
  }

  /** Vse URL-je ploščic za območje (za prenos v predpomnilnik pred lovom). */
  static vsiUrlji(okvir: L.LatLngBounds = MEJE_KARTE): string[] {
    const urlji = new Set<string>(['vegetacija', 'relief', 'ortofoto', 'plastnice'].map((s) => pot(s)))
    for (const k of KARTA.kosi) {
      if (!okvir.intersects(L.latLngBounds(k.meje))) continue
      for (const s of ['vegetacija', 'relief', 'ortofoto'] as const) if (k.ima[s]) urlji.add(pot(s, k.id))
      if (k.ima.plastnice) urlji.add(`/karta/plastnice_${k.id}.js`)
    }
    for (const k of ORTO16)
      if (okvir.intersects(L.latLngBounds(k.meje))) urlji.add(`/karta/orto16_${k.id}.jpg`)
    return [...urlji]
  }

  private posodobiKose(): void {
    const z = this.map.getZoom()
    const blizu = z >= ZOOM_KOSI
    const vidno = this.map.getBounds().pad(0.4)
    const zeljen = pot(this.podlaga)
    if (!(this.pregled as unknown as { _url: string })._url.endsWith(zeljen)) this.pregled.setUrl(zeljen)

    for (const k of this.kosi) {
      const prikazi = blizu && vidno.intersects(k.okvir)
      const st = this.stanjePlastnic[k.id]
      const hocemPlastnice = prikazi && this.plastnice && k.ima.plastnice
      if (hocemPlastnice && st === undefined) this.naloziPlastnice(k.id)
      if (st && typeof st === 'object') {
        if (hocemPlastnice) st.crte.addTo(this.map)
        else st.crte.remove()
        if (hocemPlastnice && z >= ZOOM_OZNAKE) st.oznake.addTo(this.map)
        else st.oznake.remove()
      }
      const url = pot(this.podlaga, k.id)
      if (!prikazi || !k.ima[this.podlaga]) {
        k.sloj?.remove()
        k.sloj = null
      } else if (!k.sloj) {
        k.sloj = L.imageOverlay(url, k.okvir, { pane: 'podlaga', interactive: false }).addTo(this.map)
      } else if (!(k.sloj as unknown as { _url: string })._url.endsWith(url)) {
        k.sloj.setUrl(url)
      }
    }

    const vidno16 = this.map.getBounds().pad(0.2)
    const hocem16 = this.podlaga === 'ortofoto' && z >= ZOOM_ORTO16
    for (const k of this.orto16) {
      if (hocem16 && vidno16.intersects(k.okvir)) {
        if (!k.sloj)
          k.sloj = L.imageOverlay(`/karta/orto16_${k.id}.jpg`, k.okvir, {
            pane: 'podlaga16',
            interactive: false,
          }).addTo(this.map)
      } else if (k.sloj) {
        k.sloj.remove()
        k.sloj = null
      }
    }
  }

  private naloziPlastnice(id: string): void {
    this.stanjePlastnic[id] = 'nalagam'
    const s = document.createElement('script')
    s.src = `/karta/plastnice_${id}.js`
    s.onload = () => {
      const podatki = window.PLASTNICE?.[id]
      this.stanjePlastnic[id] = podatki ? this.zgradiPlastnice(podatki) : 'napaka'
      this.posodobiKose()
    }
    s.onerror = () => {
      this.stanjePlastnic[id] = 'napaka'
    }
    document.head.appendChild(s)
  }

  private zgradiPlastnice(podatki: [number, number, number[]][]): {
    crte: L.LayerGroup
    oznake: L.LayerGroup
  } {
    const crte = L.layerGroup()
    const oznake = L.layerGroup()
    for (const [h, glavna, t] of podatki) {
      const tocke: L.LatLngTuple[] = []
      for (let i = 0; i < t.length; i += 2) tocke.push([t[i]!, t[i + 1]!])
      crte.addLayer(
        L.polyline(tocke, {
          renderer: this.platno,
          color: glavna ? '#6e320a' : '#783c14',
          weight: glavna ? 1.8 : 0.9,
          opacity: glavna ? 0.9 : 0.6,
          interactive: false,
        }),
      )
      if (!glavna || tocke.length < 8) continue
      for (const f of tocke.length > 40 ? [0.3, 0.7] : [0.5]) {
        const i = Math.max(1, Math.min(tocke.length - 2, Math.round(f * (tocke.length - 1))))
        const a = this.map.project(tocke[i - 1]!, 0)
        const b = this.map.project(tocke[i + 1]!, 0)
        let kot = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
        if (kot > 90) kot -= 180
        else if (kot < -90) kot += 180
        oznake.addLayer(
          L.marker(tocke[i]!, {
            interactive: false,
            keyboard: false,
            pane: 'plastnice',
            icon: L.divIcon({
              className: 'oznaka-plastnice',
              iconSize: [0, 0],
              html: `<span style="transform:translate(-50%,-50%) rotate(${kot.toFixed(1)}deg)">${h}</span>`,
            }),
          }),
        )
      }
    }
    return { crte, oznake }
  }
}
