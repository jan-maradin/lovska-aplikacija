import { describe, expect, it } from 'vitest'
import { kandidati, mojeStojisce, pogledPogona, type VrsticaRazporeditve } from './razporeditev'

const stojisca = [
  { id: 's1', oznaka: '1', polozaj: [45.8777, 14.3472] as [number, number], zaklenjeno_za: null },
  { id: 's2', oznaka: '2', polozaj: [45.8785, 14.3463] as [number, number], zaklenjeno_za: null },
  { id: 's3', oznaka: '3', polozaj: [45.8795, 14.3461] as [number, number], zaklenjeno_za: null },
]
const ud = [
  { id: 'a', ime: 'Ana', zelena_vloga: 'strelec', prisoten: false, odgovor: 'pridem' },
  { id: 'b', ime: 'Bor', zelena_vloga: 'strelec', prisoten: false, odgovor: 'pridem' },
  { id: 'c', ime: 'Cene', zelena_vloga: 'gonjac', prisoten: false, odgovor: 'pridem' },
  { id: 'd', ime: 'Dare', zelena_vloga: 'strelec', prisoten: false, odgovor: 'morda' },
]
const v = (x: Partial<VrsticaRazporeditve>): VrsticaRazporeditve => ({
  id: x.udelezba_id!,
  pogon_id: 'p',
  udelezba_id: 'a',
  vloga: 'strelec',
  stojisce_pogona_id: null,
  nastavljac_id: null,
  iz_zreba: false,
  ...x,
})

describe('kandidati', () => {
  it('pred zborom prijavljeni, po zboru samo prisotni', () => {
    expect(kandidati(ud).map((u) => u.id)).toEqual(['a', 'b', 'c'])
    expect(kandidati(ud.map((u) => ({ ...u, prisoten: u.id === 'b' }))).map((u) => u.id)).toEqual(['b'])
  })
})

describe('pogledPogona', () => {
  it('loči zasedena stojišča, proste ljudi in druge vloge', () => {
    const p = pogledPogona(
      stojisca,
      [v({ udelezba_id: 'a', stojisce_pogona_id: 's2' }), v({ udelezba_id: 'c', vloga: 'gonjac' })],
      ud,
    )
    expect(p.zasedenost.get('s2')?.udelezba_id).toBe('a')
    expect(p.prosti.map((u) => u.id)).toEqual(['b'])
    expect(p.drugeVloge).toHaveLength(1)
    expect(p.prostaStojisca).toBe(2)
  })
})

describe('mojeStojisce', () => {
  it('soseda z imeni in razdaljami, nastavljač', () => {
    const imena = new Map([
      ['a', 'Ana'],
      ['b', 'Bor'],
      ['c', 'Cene'],
    ])
    const m = mojeStojisce(
      'a',
      stojisca,
      [
        v({ udelezba_id: 'a', stojisce_pogona_id: 's2', nastavljac_id: 'c' }),
        v({ udelezba_id: 'b', stojisce_pogona_id: 's3' }),
      ],
      imena,
    )!
    expect(m.stojisce.oznaka).toBe('2')
    expect(m.levo).toMatchObject({ oznaka: '1', ime: null })
    expect(m.desno).toMatchObject({ oznaka: '3', ime: 'Bor' })
    expect(m.desno!.razdalja).toBeGreaterThan(50)
    expect(m.nastavljac).toBe('Cene')
  })
  it('brez stojišča ni kartice', () => {
    expect(mojeStojisce('x', stojisca, [], new Map())).toBeNull()
  })
})
