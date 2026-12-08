import { describe, expect, it } from 'vitest'
import { varnoIme, vCsv } from './izvoz'

describe('CSV', () => {
  it('podpičje, BOM in narekovaji', () => {
    const csv = vCsv([
      ['Ime', 'Opomba'],
      ['Žiga', 'pravi "da"; potem odide'],
      ['Ana', null],
    ])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('Žiga;"pravi ""da""; potem odide"')
    expect(csv.endsWith('Ana;')).toBe(true)
  })
  it('varno ime datoteke', () => {
    expect(varnoIme('Skupni lov – Šmarna gora 9. 1. 2027')).toBe('skupni-lov-smarna-gora-9-1-2027')
  })
})
