// Oblikovni sistem oznak na karti: ena koda za vse strani (lovišče, pogoni, lov, teren).
// Oznake so HTML/SVG (L.divIcon), slog je v index.css (razredi oz-*).
import L from 'leaflet'
import { puscicaSmeri, tockeVzdolz, type LatLng } from '@/lib/geo'

const ZNAKI_HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Ubeži besedilo za vstavljanje v HTML oznake (imena, oznake stojišč vpišejo uporabniki). */
export const varno = (s: string) => s.replace(/[&<>"']/g, (z) => ZNAKI_HTML[z]!)

/** Barva iz baze je že preverjena (#rrggbb); tu še enkrat, ker gre v atribut HTML. */
export const varnaBarva = (b: string | null | undefined, privzeta = '#d6302b') =>
  b && /^#[0-9a-fA-F]{6}$/.test(b) ? b : privzeta

/**
 * Vsebina oblačka (tooltip): Leaflet niz vstavi kot HTML, element pa ne. Za vsako besedilo,
 * ki ga lahko vpiše uporabnik (ime risbe, ime gosta), uporabi to, nikoli niza.
 */
export function besediloOblacka(besedilo: string): HTMLSpanElement {
  const el = document.createElement('span')
  el.textContent = besedilo
  return el
}

export type StanjeStojisca = 'privzeto' | 'jaz' | 'levo' | 'desno' | 'prosto' | 'izbrano'
export type VrstaTocke = 'stojisce' | 'preza' | 'zbiralisce' | 'parkirisce' | 'krmisce' | 'mejnik' | 'drugo'

/** Glifi (24×24, črta 2): preproste, berljive pri majhni velikosti. */
const GLIF: Record<string, string> = {
  zastava: '<path d="M6 21V4m0 1h11l-2.5 4L17 13H6"/>',
  parkirisce: '<path d="M8 20V5h5.5a4 4 0 0 1 0 8H8"/>',
  krmisce: '<path d="M4 11h16l-2 8H6l-2-8Zm2 0 3-6h6l3 6"/>',
  mejnik: '<path d="M8 21V8l4-4 4 4v13M6 21h12"/>',
  preza: '<path d="M7 21 9 9h6l2 12M8 9l4-5 4 5M10 14h4"/>',
  tocka: '<circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"/>',
  zacetek: '<path d="M9 7l8 5-8 5V7Z" fill="currentColor"/>',
  konec: '<path d="M7 21V4m0 1h10v7H7"/><path d="M12 5v7M7 8.5h10" stroke-width="1.4"/>',
}

const BARVA_PINA: Record<VrstaTocke, [string, string]> = {
  stojisce: ['#2b332f', '#111614'],
  preza: ['#2b332f', '#111614'],
  zbiralisce: ['#2f9a55', '#1a6b37'],
  parkirisce: ['#2f86e6', '#1a5fb4'],
  krmisce: ['#b4733a', '#7d4a1d'],
  mejnik: ['#7c8580', '#4f5753'],
  drugo: ['#7c8580', '#4f5753'],
}

function svgGlif(ime: string, velikost = 15, barva = '#fff') {
  return `<svg viewBox="0 0 24 24" width="${velikost}" height="${velikost}" fill="none" stroke="${barva}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${GLIF[ime] ?? GLIF.tocka}</svg>`
}

/** Iz starih razredov (»jaz«, »tip-preza« …) razbere stanje in vrsto. */
export function razberiRazred(razred = ''): { stanje: StanjeStojisca; tip: VrstaTocke } {
  const r = razred.split(/\s+/)
  const stanje =
    (['jaz', 'levo', 'desno', 'izbrano'] as const).find((s) => r.includes(s)) ??
    (r.includes('prazno') ? 'prosto' : 'privzeto')
  const tip = (r.find((x) => x.startsWith('tip-'))?.slice(4) ?? 'stojisce') as VrstaTocke
  return { stanje, tip }
}

/**
 * Značka stojišča: krog s številko, beli rob in mehka senca; stanje določa barvo
 * (jaz rdeča z utripom, levi modra, desni vijolična, prosto belo). Po želji
 * stožec smeri pogleda proti pogonu in ime pod značko.
 */
export function ikonaZnacke(
  oznaka: string,
  o: { stanje?: StanjeStojisca; tip?: VrstaTocke; smer?: number | null; ime?: string | null } = {},
): L.DivIcon {
  const stanje = o.stanje ?? 'privzeto'
  const tip = o.tip ?? 'stojisce'
  if (tip !== 'stojisce' && tip !== 'preza') return ikonaPina(tip, oznaka)
  const stozec =
    o.smer !== undefined && o.smer !== null
      ? `<svg class="oz-st__stozec" viewBox="0 0 120 120" style="transform:rotate(${o.smer.toFixed(0)}deg)"><defs><radialGradient id="g" cx="60" cy="60" r="58" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><path d="M60 60 L38 6 A58 58 0 0 1 82 6 Z" fill="url(#g)"/></svg>`
      : ''
  const ime = o.ime ? `<span class="oz-st__ime">${varno(o.ime)}</span>` : ''
  return L.divIcon({
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    tooltipAnchor: [0, -18],
    html: `<div class="oz-st oz-st--${stanje}${tip === 'preza' ? ' oz-st--preza' : ''}">${stozec}<span class="oz-st__znak">${varno(oznaka)}</span>${ime}</div>`,
  })
}

/** Pin s simbolom za kraje (zbor, parkirišče, krmišče, mejnik) in točkovne risbe. */
export function ikonaPina(tip: VrstaTocke | 'risba', napis = '', barva?: string): L.DivIcon {
  const [a, b] = barva ? [varnaBarva(barva), varnaBarva(barva)] : BARVA_PINA[tip === 'risba' ? 'drugo' : tip]
  const glif =
    tip === 'zbiralisce'
      ? 'zastava'
      : tip === 'parkirisce'
        ? 'parkirisce'
        : tip === 'krmisce'
          ? 'krmisce'
          : tip === 'mejnik'
            ? 'mejnik'
            : 'tocka'
  const id = `p${Math.random().toString(36).slice(2, 8)}`
  return L.divIcon({
    className: '',
    iconSize: [34, 46],
    iconAnchor: [17, 43],
    tooltipAnchor: [0, -38],
    html: `<div class="oz-pin"><svg viewBox="0 0 34 46" width="34" height="46"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><ellipse cx="17" cy="43" rx="6" ry="2.2" fill="rgba(0,0,0,.35)"/><path d="M17 42 C17 42 3.5 27.5 3.5 17 A13.5 13.5 0 0 1 30.5 17 C30.5 27.5 17 42 17 42 Z" fill="url(#${id})" stroke="#fff" stroke-width="2.2"/></svg><span class="oz-pin__glif">${svgGlif(glif)}</span>${napis ? `<span class="oz-pin__napis">${varno(napis)}</span>` : ''}</div>`,
  })
}

/**
 * Začetek ali konec poti (gonjač): začetek je bel obroč v barvi poti s polnim trikotnikom,
 * konec temna značka z zastavico.
 */
export function ikonaKoncaPoti(vrsta: 'zacetek' | 'konec', barva: string): L.DivIcon {
  const glif = vrsta === 'zacetek' ? svgGlif('zacetek', 13, barva) : svgGlif('konec', 13)
  return L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div class="oz-konec oz-konec--${vrsta}" style="--b:${barva}">${glif}</div>`,
  })
}

/** Šibrona v črti poti: bela, ostra, z rahlo senco; obrnjena v smer hoje. */
function ikonaSibrone(kot: number, velikost: number): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [velikost, velikost],
    iconAnchor: [velikost / 2, velikost / 2],
    html: `<svg class="oz-sibrona" viewBox="0 0 20 20" width="${velikost}" height="${velikost}" style="transform:rotate(${kot.toFixed(1)}deg)"><path d="M5.5 12.5 10 7.5l4.5 5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  })
}

/**
 * Pot na karti v slogu sodobnih navigacij: mehka senca, bel rob, polna barva s svetlejšo
 * sredino in bele šibrone v smeri hoje na enakih razmikih na zaslonu (preračun ob povečavi).
 */
export function potNaKarti(
  tocke: LatLng[],
  o: {
    barva: string
    debelina?: number
    prosojnost?: number
    interaktivna?: boolean
    /** Razmik šibron v pikslih; 0 = brez. */
    razmik?: number
  },
): L.FeatureGroup {
  const d = o.debelina ?? 6
  const a = o.prosojnost ?? 1
  const g = L.featureGroup()
  const crta = (barva: string, sirina: number, prosojnost: number, dodatno: L.PolylineOptions = {}) =>
    L.polyline(tocke, {
      color: barva,
      weight: sirina,
      opacity: prosojnost,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
      ...dodatno,
    }).addTo(g)
  crta('#06110b', d + 9, 0.22 * a, { className: 'oz-pot-senca' })
  crta('#ffffff', d + 4, 0.96 * a)
  crta(o.barva, d, a, { interactive: !!o.interaktivna })
  crta('#ffffff', Math.max(1.2, d * 0.28), 0.32 * a, { className: 'oz-pot-sij' })

  const razmik = o.razmik ?? 72
  if (razmik > 0 && tocke.length > 1) {
    const sibrone = L.layerGroup().addTo(g)
    let karta: L.Map | null = null
    const izrisi = () => {
      sibrone.clearLayers()
      if (!karta) return
      const m = karta
      for (const t of tockeVzdolz(
        tocke,
        (ll) => {
          const p = m.latLngToLayerPoint(ll)
          return [p.x, p.y]
        },
        razmik,
      ))
        L.marker(m.layerPointToLatLng([t.x, t.y]), {
          icon: ikonaSibrone(t.kot, Math.round(d * 2.3 + 4)),
          interactive: false,
          keyboard: false,
        }).addTo(sibrone)
    }
    g.on('add', (e) => {
      karta = (e.target as L.Layer & { _map: L.Map })._map
      karta.on('zoomend', izrisi)
      izrisi()
    })
    g.on('remove', () => {
      karta?.off('zoomend', izrisi)
      karta = null
    })
  }
  return g
}

/**
 * Smer gonje: široka prosojna puščica (telo in konica) z belim obrisom, kot vetrovna
 * puščica na vremenski karti. Pove smer pogona brez gneče črt.
 */
export function puscicaGonje(tocke: LatLng[], barva: string, poudarjena = true): L.FeatureGroup {
  const g = L.featureGroup()
  const obris = puscicaSmeri(tocke)
  if (!obris.length) return g
  L.polygon(obris, {
    color: '#ffffff',
    weight: 6,
    opacity: poudarjena ? 0.9 : 0.45,
    fill: false,
    lineJoin: 'round',
    interactive: false,
  }).addTo(g)
  L.polygon(obris, {
    color: barva,
    weight: 2.5,
    opacity: poudarjena ? 1 : 0.55,
    fillColor: barva,
    fillOpacity: poudarjena ? 0.42 : 0.14,
    lineJoin: 'round',
    interactive: false,
    className: 'oz-gonja',
  }).addTo(g)
  return g
}

/** Moj položaj: modra pika z belim robom in utripajočim sijem. */
export function ikonaPolozaja(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: '<div class="oz-gps"><span></span></div>',
  })
}

/** Napis na sredini območja (npr. »Pogon 1«). */
export function ikonaNapisaObmocja(napis: string, barva: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    html: `<div class="oz-obmocje" style="--b:${barva}"><i></i>${varno(napis)}</div>`,
  })
}

/** Črta z belim robom (halo) in po želji tokom (premikajoče se pike v smeri hoje). */
export function crtaSHalom(
  tocke: LatLng[],
  o: {
    barva: string
    debelina?: number
    halo?: string
    crtkano?: string
    tok?: boolean
    prosojnost?: number
    interaktivna?: boolean
  },
): L.FeatureGroup {
  const d = o.debelina ?? 4
  // FeatureGroup: oblaček in klik delujeta na celi črti
  const g = L.featureGroup()
  L.polyline(tocke, {
    color: o.halo ?? '#ffffff',
    weight: d + 4,
    opacity: 0.9 * (o.prosojnost ?? 1),
    lineCap: 'round',
    lineJoin: 'round',
    interactive: false,
    className: 'oz-halo',
  }).addTo(g)
  L.polyline(tocke, {
    color: o.barva,
    weight: d,
    opacity: o.prosojnost ?? 1,
    dashArray: o.crtkano,
    lineCap: 'round',
    lineJoin: 'round',
    interactive: !!o.interaktivna,
  }).addTo(g)
  if (o.tok)
    L.polyline(tocke, {
      color: '#ffffff',
      weight: Math.max(2, d - 2),
      opacity: 0.9,
      lineCap: 'round',
      interactive: false,
      className: 'oz-tok',
    }).addTo(g)
  return g
}
