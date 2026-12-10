// Združevanje bližnjih oznak v skupine (oddaljen pogled): čista logika v pikslih zaslona.

/** Od te povečave naprej so vse oznake polne in posamezne (brez skupin). */
export const ZOOM_BLIZU = 16

/** Polmer skupine v pikslih: oznake, bližje od tega, bi se na zaslonu prekrivale. */
export const POLMER_SKUPINE = 56

export type TockaNaZaslonu = { id: string; x: number; y: number }
export type Skupina = { ids: string[]; x: number; y: number }

/** En prehod: vsaka še nedodeljena skupina (po vrsti) vzame vse nedodeljene v polmeru. */
function prehod(skupine: Skupina[], r2: number): Skupina[] {
  const dodeljena = new Array<boolean>(skupine.length).fill(false)
  const izid: Skupina[] = []
  for (let i = 0; i < skupine.length; i++) {
    if (dodeljena[i]) continue
    const a = skupine[i]!
    dodeljena[i] = true
    const ids = [...a.ids]
    let sx = a.x * a.ids.length
    let sy = a.y * a.ids.length
    for (let j = i + 1; j < skupine.length; j++) {
      if (dodeljena[j]) continue
      const b = skupine[j]!
      const dx = b.x - a.x
      const dy = b.y - a.y
      if (dx * dx + dy * dy <= r2) {
        dodeljena[j] = true
        ids.push(...b.ids)
        sx += b.x * b.ids.length
        sy += b.y * b.ids.length
      }
    }
    izid.push({ ids, x: sx / ids.length, y: sy / ids.length })
  }
  return izid
}

/**
 * Pohlepno združevanje v pikslih zaslona. Koordinate so absolutni piksli pri dani povečavi
 * (map.project), zato je izid neodvisen od premika karte. Prehodi se ponavljajo, dokler sta
 * si dve skupini (njuni središči, povprečji točk) bližje od polmera, da se žetoni ne prekrivajo.
 * Posamezna točka je skupina z enim id.
 */
export function zdruziBliznje(tocke: TockaNaZaslonu[], polmer = POLMER_SKUPINE): Skupina[] {
  const r2 = polmer * polmer
  let skupine: Skupina[] = tocke.map((t) => ({ ids: [t.id], x: t.x, y: t.y }))
  for (;;) {
    const nove = prehod(skupine, r2)
    if (nove.length === skupine.length) return nove
    skupine = nove
  }
}

/**
 * Skupine (z več kot eno točko) v polmeru fiksne oznake (npr. moje stojišče, ki se ne združuje)
 * odmakne na rob polmera v smeri od nje, da se žetona ne prekrivata. Položaj skupine je le
 * približen, zato premik ne zavaja; posameznih točk ne premika.
 */
export function odmakniOdFiksnih(
  skupine: Skupina[],
  fiksne: { x: number; y: number }[],
  polmer = POLMER_SKUPINE,
): Skupina[] {
  return skupine.map((g) => {
    if (g.ids.length < 2) return g
    let { x, y } = g
    for (const f of fiksne) {
      const dx = x - f.x
      const dy = y - f.y
      const d = Math.hypot(dx, dy)
      if (d >= polmer) continue
      // na isti točki: odmakni navzgor (nad značko)
      const [ux, uy] = d < 1e-6 ? [0, -1] : [dx / d, dy / d]
      x = f.x + ux * polmer
      y = f.y + uy * polmer
    }
    return x === g.x && y === g.y ? g : { ...g, x, y }
  })
}
