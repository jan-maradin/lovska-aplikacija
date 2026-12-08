import { describe, expect, it } from 'vitest'
import { obvezno, sporociloNapake } from './napake'

describe('sporociloNapake', () => {
  it('prevede napake prijave', () => {
    expect(sporociloNapake({ message: 'Invalid login credentials' })).toBe('Napačen e-naslov ali geslo.')
  })
  it('obdrži slovensko sporočilo naših RPC funkcij', () => {
    expect(sporociloNapake({ code: '23514', message: 'Vsa mesta so zasedena' })).toBe('Vsa mesta so zasedena')
  })
  it('RLS zavrnitev pokaže kot manjkajoče pravice', () => {
    expect(sporociloNapake({ code: '42501', message: 'new row violates row-level security policy' })).toBe(
      'Za to nimaš pravic.',
    )
  })
  it('omrežna napaka', () => {
    expect(sporociloNapake(new TypeError('Failed to fetch'))).toMatch(/Ni povezave/)
  })
  it('neznana angleška napaka dobi privzeto sporočilo', () => {
    expect(sporociloNapake({ message: 'something odd' })).toBe('Nekaj je šlo narobe. Poskusi znova.')
  })
})

describe('obvezno', () => {
  it('vrne podatke ali vrže napako', () => {
    expect(obvezno({ data: 1, error: null })).toBe(1)
    expect(() => obvezno({ data: null, error: { message: 'x' } })).toThrow()
  })
})
