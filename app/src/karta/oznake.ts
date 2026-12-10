// Oblikovni sistem oznak na karti: ena koda za vse strani (lovišče, pogoni, lov, teren).
// Oznake so HTML/SVG (L.divIcon), slog je v index.css (razredi oz-*).
import L from 'leaflet'
import { puscicaSmeri, tockeVzdolz, type LatLng } from '@/lib/geo'

const ZNAKI_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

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
  cilj: '<path d="M5 12h14M13 6l6 6-6 6"/>',
}

/** Hoja (gonjač): poln glif, zato posebej. */
const GLIF_HOJA =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="#fff"><circle cx="13.5" cy="4" r="2.2"/><path d="M10.6 8.2 8 9.6 6.8 13l1.8.6.9-2.4 1.2-.6-1.4 7L6 21.4l1.4 1.2 3.6-3.8.8-3 2 2.2V22h1.9v-5.8l-2.3-2.6.7-3.2 1 1.9 3.3 1.2.6-1.7-2.6-1-1.4-2.9a2.2 2.2 0 0 0-2.3-1.2l-2.1.3Z"/></svg>'

const BARVA_PINA: Record<VrstaTocke, [string, string]> = {
  stojisce: ['#5b6661', '#141a17'],
  preza: ['#5b6661', '#141a17'],
  zbiralisce: ['#4fc77a', '#11592b'],
  parkirisce: ['#5aa6ff', '#1652a3'],
  krmisce: ['#d79a5f', '#6e3f17'],
  mejnik: ['#a3aba7', '#4a524e'],
  drugo: ['#a3aba7', '#4a524e'],
}

function svgGlif(ime: string, velikost = 15, barva = '#fff') {
  return `<svg viewBox="0 0 24 24" width="${velikost}" height="${velikost}" fill="none" stroke="${barva}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${GLIF[ime] ?? GLIF.tocka}</svg>`
}

/** Barva, premešana proti beli (f > 0) ali črni (f < 0); vhod je že preverjen #rrggbb. */
export function odtenek(barva: string, f: number): string {
  const b = varnaBarva(barva)
  const cilj = f > 0 ? 255 : 0
  const k = Math.abs(f)
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const v = parseInt(b.slice(i, i + 2), 16)
        return Math.round(v + (cilj - v) * k)
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  )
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

/** Dvignjena značka: senca na tleh, steber in disk; sidro je točka na tleh (sredina 40×40). */
function dvignjena(
  razredi: string,
  vsebina: string,
  o: { slog?: string; tla?: string; stozec?: string; spodaj?: string; ob?: string } = {},
): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    tooltipAnchor: [0, -34],
    html: `<div class="oz-dvig ${razredi}"${o.slog ? ` style="${o.slog}"` : ''}>${o.tla ?? ''}${o.stozec ?? ''}<i class="oz-dvig__senca"></i><i class="oz-dvig__stebel"></i><span class="oz-dvig__disk">${vsebina}</span>${o.spodaj ?? ''}${o.ob ?? ''}</div>`,
  })
}

/** Stožec pogleda: preliv, ki z razdaljo ugasne; robova ugasneta enako. */
function stozecPogleda(smer: number, barva: string, moc: number, robova: boolean): string {
  const id = `ozs${barva.slice(1)}${Math.round(moc * 100)}`
  return `<svg class="oz-dvig__stozec" viewBox="-65 -65 130 130" style="transform:rotate(${smer.toFixed(0)}deg)"><defs><radialGradient id="${id}" cx="0" cy="0" r="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${barva}" stop-opacity="${moc}"/><stop offset=".55" stop-color="${barva}" stop-opacity="${(moc * 0.45).toFixed(2)}"/><stop offset="1" stop-color="${barva}" stop-opacity="0"/></radialGradient><radialGradient id="${id}r" cx="0" cy="0" r="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${barva}" stop-opacity=".95"/><stop offset="1" stop-color="${barva}" stop-opacity="0"/></radialGradient></defs><path d="M0 0 L-27.2 -55.7 A62 62 0 0 1 27.2 -55.7 Z" fill="url(#${id})"/>${robova ? `<path d="M-27.2 -55.7 L0 0 L27.2 -55.7" fill="none" stroke="url(#${id}r)" stroke-width="1.6" stroke-linecap="round"/>` : ''}</svg>`
}

const BARVA_STOZCA: Record<string, [string, number]> = {
  jaz: ['#d6302b', 0.55],
  sosed: ['#1d2320', 0.35],
  izbrano: ['#1a6b37', 0.4],
  privzeto: ['#1d2320', 0.22],
  prosto: ['#1d2320', 0.18],
}

/**
 * Značka stojišča: dvignjen disk s številko. Moje je rdeče in najvišje z valom na tleh, soseda
 * (levo/desno) bela, ostala temna, prosta svetla. V oddaljenem pogledu (razred »karta-dalec«)
 * so tuja stojišča ploska in manjša. Po želji stožec smeri pogleda in ime pod značko.
 */
export function ikonaZnacke(
  oznaka: string,
  o: { stanje?: StanjeStojisca; tip?: VrstaTocke; smer?: number | null; ime?: string | null } = {},
): L.DivIcon {
  const stanje = o.stanje ?? 'privzeto'
  const tip = o.tip ?? 'stojisce'
  if (tip !== 'stojisce' && tip !== 'preza') return ikonaPina(tip, oznaka)
  const vrsta = stanje === 'levo' || stanje === 'desno' ? 'sosed' : stanje
  const [barvaStozca, moc] = BARVA_STOZCA[vrsta]!
  return dvignjena(
    `oz-dvig--${vrsta}${tip === 'preza' ? ' oz-dvig--preza' : ''}`,
    `<b>${varno(oznaka)}</b>`,
    {
      tla: vrsta === 'jaz' ? '<i class="oz-dvig__tla"></i>' : '',
      stozec:
        o.smer !== undefined && o.smer !== null
          ? stozecPogleda(o.smer, barvaStozca, moc, vrsta === 'jaz' || vrsta === 'sosed')
          : '',
      spodaj: o.ime ? `<span class="oz-dvig__ime oz-halo">${varno(o.ime)}</span>` : '',
    },
  )
}

/** Dvignjen žeton s simbolom za kraje (zbor, parkirišče, krmišče, mejnik) in točkovne risbe. */
export function ikonaPina(tip: VrstaTocke | 'risba', napis = '', barva?: string): L.DivIcon {
  const [a, b] = barva
    ? [odtenek(barva, 0.3), odtenek(barva, -0.35)]
    : BARVA_PINA[tip === 'risba' ? 'drugo' : tip]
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
  return dvignjena('oz-dvig--pin', svgGlif(glif, 16), {
    slog: `--c1:${a};--c2:${b}`,
    ob: napis
      ? `<span class="oz-dvig__napis oz-halo" style="color:${odtenek(b, -0.2)}">${varno(napis)}</span>`
      : '',
  })
}

/**
 * Skupina bližnjih oznak v oddaljenem pogledu: dvignjen žeton s številom in robom »kupa«
 * (dva zamaknjena diska zadaj). Večji pri več oznakah; cilj dotika 44 px.
 */
export function ikonaSkupine(stevilo: number): L.DivIcon {
  const velikost = stevilo >= 10 ? ' oz-dvig--skupina-velika' : ''
  return L.divIcon({
    className: '',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `<div class="oz-dvig oz-dvig--skupina${velikost}"><i class="oz-dvig__senca"></i><i class="oz-dvig__stebel"></i><span class="oz-dvig__disk"><b>${Math.max(0, Math.floor(stevilo))}</b></span></div>`,
  })
}

/** Začetek (hoja) ali konec (puščica) poti: dvignjen žeton v barvi poti. */
export function ikonaKoncaPoti(vrsta: 'zacetek' | 'konec', barva: string): L.DivIcon {
  return dvignjena(
    `oz-dvig--konec${vrsta === 'konec' ? ' oz-dvig--cilj' : ''}`,
    vrsta === 'zacetek' ? GLIF_HOJA : svgGlif('cilj', 13),
    { slog: `--c1:${odtenek(barva, 0.3)};--c2:${odtenek(barva, -0.25)}` },
  )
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
 * Pot na karti kot cev: mehka senca na tleh (zamaknjena navzdol), bel rob, temnejši rob, polna
 * barva in odsev po sredini; bele šibrone v smeri hoje na enakih razmikih na zaslonu.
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
  crta('#000', d + 5, 0.45 * a, { className: 'oz-pot-senca' })
  crta('#ffffff', d + 4.5, 0.96 * a)
  crta(odtenek(o.barva, -0.28), d + 0.6, a)
  crta(o.barva, Math.max(1.5, d - 0.8), a, { interactive: !!o.interaktivna })
  crta('#ffffff', Math.max(1.3, d * 0.3), 0.5 * a, { className: 'oz-pot-sij' })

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
          icon: ikonaSibrone(t.kot, Math.round(d * 1.9 + 3)),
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

/** Napis območja (npr. »Pogon 1«): razprte velike črke z belim robom, nad točko. */
export function ikonaNapisaObmocja(napis: string, barva: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    html: `<span class="oz-obmocje oz-halo" style="color:${odtenek(barva, -0.3)}">${varno(napis)}</span>`,
  })
}

/** Črta z belim robom (halo), mehko senco in po želji tokom (premikajoče se pike v smeri hoje). */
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
  const a = o.prosojnost ?? 1
  // FeatureGroup: oblaček in klik delujeta na celi črti
  const g = L.featureGroup()
  L.polyline(tocke, {
    color: '#000',
    weight: d + 4,
    opacity: 0.35 * a,
    lineCap: 'round',
    lineJoin: 'round',
    interactive: false,
    className: 'oz-pot-senca',
  }).addTo(g)
  L.polyline(tocke, {
    color: o.halo ?? '#ffffff',
    weight: d + 4,
    opacity: 0.95 * a,
    lineCap: 'round',
    lineJoin: 'round',
    interactive: false,
  }).addTo(g)
  L.polyline(tocke, {
    color: o.barva,
    weight: d,
    opacity: a,
    dashArray: o.crtkano,
    lineCap: 'round',
    lineJoin: 'round',
    interactive: !!o.interaktivna,
  }).addTo(g)
  if (o.tok)
    L.polyline(tocke, {
      color: '#ffffff',
      weight: Math.max(2, d - 1.5),
      opacity: 0.95,
      lineCap: 'round',
      interactive: false,
      className: 'oz-tok',
    }).addTo(g)
  return g
}
