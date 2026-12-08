import { describe, expect, it } from 'vitest'
import {
  azimut,
  dolzina,
  minuteHoje,
  puscicaSmeri,
  tockeVzdolz,
  oblikujRazdaljo,
  povrsinaHa,
  primerjajOznake,
  razdalja,
  razdaljaDoCrte,
  sosedje,
  stranNeba,
  vEwkt,
} from './geo'

const st1: [number, number] = [45.8776815, 14.3472372]
const st2: [number, number] = [45.8784585, 14.3463275]

describe('razdalja in azimut', () => {
  it('razdalja med stojiščema iz dema je ~110 m', () => {
    expect(razdalja(st1, st2)).toBeGreaterThan(100)
    expect(razdalja(st1, st2)).toBeLessThan(120)
  })
  it('azimut proti severu je 0, proti vzhodu 90', () => {
    expect(azimut([45, 14], [46, 14])).toBeCloseTo(0, 5)
    expect(azimut([45, 14], [45, 14.001])).toBeCloseTo(90, 1)
  })
  it('strani neba', () => {
    expect(stranNeba(0)).toBe('S')
    expect(stranNeba(44)).toBe('SV')
    expect(stranNeba(359)).toBe('S')
    expect(stranNeba(-90)).toBe('Z')
    expect(stranNeba(225)).toBe('JZ')
  })
  it('dolžina črte je vsota odsekov', () => {
    expect(dolzina([st1, st2, st1])).toBeCloseTo(2 * razdalja(st1, st2), 6)
  })
})

describe('oblikovanje', () => {
  it('zaokroži na 5 m in preklopi na km', () => {
    expect(oblikujRazdaljo(112)).toBe('110 m')
    expect(oblikujRazdaljo(1530)).toBe('1,5 km')
    expect(oblikujRazdaljo(Number.NaN)).toBe('–')
  })
  it('čas hoje', () => {
    expect(minuteHoje(1000, 0)).toBe(15)
    expect(minuteHoje(1000, 100)).toBe(25)
    expect(minuteHoje(0)).toBe(1)
  })
})

describe('sosedje', () => {
  const linija = [
    { id: 'a', oznaka: '1', polozaj: st1 },
    { id: 'b', oznaka: '2', polozaj: st2 },
    { id: 'c', oznaka: '3', polozaj: [45.879, 14.345] as [number, number] },
  ]
  it('srednje stojišče ima oba soseda', () => {
    const s = sosedje(linija, 'b')
    expect(s.levo?.stojisce.id).toBe('a')
    expect(s.desno?.stojisce.id).toBe('c')
  })
  it('robno stojišče ima enega', () => {
    expect(sosedje(linija, 'a').levo).toBeNull()
    expect(sosedje(linija, 'c').desno).toBeNull()
  })
  it('neznano stojišče', () => {
    expect(sosedje(linija, 'x')).toEqual({ levo: null, desno: null })
  })
})

describe('EWKT', () => {
  it('točka in zaprt poligon', () => {
    expect(vEwkt({ type: 'Point', coordinates: [14.3, 45.8] })).toBe('SRID=4326;POINT(14.3 45.8)')
    expect(
      vEwkt({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
          ],
        ],
      }),
    ).toBe('SRID=4326;POLYGON((0 0,1 0,1 1,0 0))')
  })
})

describe('površina in oznake', () => {
  it('kvadrat 0,01° pri 45° je ~87 ha', () => {
    const ha = povrsinaHa([
      [45, 14],
      [45, 14.01],
      [45.01, 14.01],
      [45.01, 14],
    ])
    expect(ha).toBeGreaterThan(80)
    expect(ha).toBeLessThan(95)
  })
  it('naravni vrstni red oznak', () => {
    expect(['10', '2', '1', '10a'].sort(primerjajOznake)).toEqual(['1', '2', '10', '10a'])
  })
})

describe('razdalja do črte', () => {
  const crta: [number, number][] = [
    [45.0, 14.0],
    [45.0, 14.01],
  ]
  it('točka nad sredino odseka', () => {
    // 0,001° zemljepisne širine ≈ 111 m
    expect(razdaljaDoCrte([45.001, 14.005], crta)).toBeGreaterThan(105)
    expect(razdaljaDoCrte([45.001, 14.005], crta)).toBeLessThan(116)
  })
  it('točka na črti je 0, za koncem se meri do krajišča', () => {
    expect(razdaljaDoCrte([45.0, 14.005], crta)).toBeLessThan(0.5)
    expect(razdaljaDoCrte([45.0, 14.011], crta)).toBeCloseTo(razdalja([45.0, 14.011], [45.0, 14.01]), 0)
  })
  it('prazna črta', () => {
    expect(razdaljaDoCrte([45, 14], [])).toBe(Infinity)
  })
})

describe('puscicaSmeri', () => {
  const zacetek: [number, number] = [45.87, 14.33]
  const konec: [number, number] = [45.87, 14.3429] // ~1 km proti vzhodu
  it('zaprt obroč s konico na koncu črte', () => {
    const o = puscicaSmeri([zacetek, konec])
    expect(o.length).toBeGreaterThanOrEqual(8)
    expect(o[0]).toEqual(o[o.length - 1])
    const najbolj = o.reduce((a, b) => (b[1] > a[1] ? b : a))
    expect(najbolj[1]).toBeCloseTo(konec[1], 6)
  })
  it('širina sorazmerna dolžini, v mejah', () => {
    const o = puscicaSmeri([zacetek, konec])
    const lat = o.map((t) => t[0])
    const sirina = (Math.max(...lat) - Math.min(...lat)) * 110540
    // glava je 2,2 × širina telesa (120 m pri 1 km)
    expect(sirina).toBeGreaterThan(200)
    expect(sirina).toBeLessThan(300)
  })
  it('premalo točk ali ničelna dolžina: prazno', () => {
    expect(puscicaSmeri([zacetek])).toEqual([])
    expect(puscicaSmeri([zacetek, zacetek])).toEqual([])
  })
})

describe('tockeVzdolz', () => {
  it('enakomerne točke ne glede na oglišča, s smerjo', () => {
    const t = tockeVzdolz(
      [
        [0, 0],
        [0, -100],
        [100, -100],
      ] as [number, number][],
      (x) => x,
      50,
      25,
    )
    expect(t.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
      [0, -25],
      [0, -75],
      [25, -100],
      [75, -100],
    ])
    expect(Math.round(t[0]!.kot)).toBe(0) // navzgor
    expect(Math.round(t[2]!.kot)).toBe(90) // desno
  })
})
