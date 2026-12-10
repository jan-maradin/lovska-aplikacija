import { describe, expect, it } from 'vitest'
import { odmakniOdFiksnih, zdruziBliznje } from './zdruzevanje'

describe('združevanje bližnjih oznak', () => {
  it('oddaljene točke ostanejo posamezne', () => {
    const s = zdruziBliznje([
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 100, y: 0 },
    ])
    expect(s.map((g) => g.ids)).toEqual([['a'], ['b']])
  })

  it('bližnje točke gredo v eno skupino s središčem v povprečju', () => {
    const s = zdruziBliznje([
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 20, y: 0 },
      { id: 'c', x: 0, y: 40 },
      { id: 'd', x: 300, y: 300 },
    ])
    expect(s).toEqual([
      { ids: ['a', 'b', 'c'], x: 20 / 3, y: 40 / 3 },
      { ids: ['d'], x: 300, y: 300 },
    ])
  })

  it('vsaka točka je v natanko eni skupini', () => {
    const tocke = Array.from({ length: 200 }, (_, i) => ({
      id: String(i),
      x: (i * 37) % 500,
      y: (i * 91) % 500,
    }))
    const ids = zdruziBliznje(tocke).flatMap((g) => g.ids)
    expect(ids.sort()).toEqual(tocke.map((t) => t.id).sort())
  })

  it('upošteva polmer', () => {
    const t = [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 30, y: 0 },
    ]
    expect(zdruziBliznje(t, 20)).toHaveLength(2)
    expect(zdruziBliznje(t, 30)).toHaveLength(1)
  })
})

describe('skupine se ne prekrivajo', () => {
  it('središča skupin so med seboj vsaj polmer narazen', () => {
    const tocke = Array.from({ length: 300 }, (_, i) => ({
      id: String(i),
      x: (i * 37) % 400,
      y: (i * 91) % 400,
    }))
    const s = zdruziBliznje(tocke, 50)
    for (const a of s)
      for (const b of s) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(50)
  })
})

describe('odmik od fiksnih oznak', () => {
  it('skupino v polmeru odmakne na rob, posamezne točke pusti', () => {
    const s = odmakniOdFiksnih(
      [
        { ids: ['a', 'b'], x: 10, y: 0 },
        { ids: ['c'], x: 5, y: 0 },
        { ids: ['d', 'e'], x: 0, y: 0 },
      ],
      [{ x: 0, y: 0 }],
      50,
    )
    expect(s[0]).toMatchObject({ x: 50, y: 0 })
    expect(s[1]).toMatchObject({ x: 5, y: 0 })
    expect(s[2]).toMatchObject({ x: 0, y: -50 })
  })
})
