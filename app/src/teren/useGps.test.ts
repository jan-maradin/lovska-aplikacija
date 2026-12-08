import { describe, expect, it } from 'vitest'
import { odmikOdStojisca } from './useGps'

describe('odmik od stojišča', () => {
  const zacetek = { naStojiscu: false, odmik: null, opozorilo: false }
  it('pred prihodom na stojišče ni opozorila', () => {
    expect(odmikOdStojisca(zacetek, 300).opozorilo).toBe(false)
  })
  it('po prihodu in odmiku nad 40 m opozori', () => {
    const prisel = odmikOdStojisca(zacetek, 12)
    expect(prisel.naStojiscu).toBe(true)
    expect(odmikOdStojisca(prisel, 30).opozorilo).toBe(false)
    expect(odmikOdStojisca(prisel, 55).opozorilo).toBe(true)
  })
  it('ob vrnitvi opozorilo izgine', () => {
    const odmaknjen = { naStojiscu: true, odmik: 60, opozorilo: true }
    expect(odmikOdStojisca(odmaknjen, 10).opozorilo).toBe(false)
  })
  it('brez položaja ostane stanje', () => {
    expect(odmikOdStojisca({ naStojiscu: true, odmik: 5, opozorilo: false }, null).naStojiscu).toBe(true)
  })
})
