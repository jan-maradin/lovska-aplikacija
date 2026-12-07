import { describe, expect, it } from 'vitest'
import {
  datumIzBaze,
  datumVBazo,
  dvojina,
  oblikujUro,
  relativniDan,
  telefonPovezava,
  zacetnice,
} from './besedila'

describe('besedila', () => {
  it('datum iz baze in nazaj brez premika pasu', () => {
    expect(datumVBazo(datumIzBaze('2027-01-09'))).toBe('2027-01-09')
  })
  it('relativni dnevi s pravilno dvojino', () => {
    const danes = new Date(2027, 0, 7)
    expect(relativniDan('2027-01-07', danes)).toBe('danes')
    expect(relativniDan('2027-01-08', danes)).toBe('jutri')
    expect(relativniDan('2027-01-09', danes)).toBe('čez 2 dneva')
    expect(relativniDan('2027-01-12', danes)).toBe('čez 5 dni')
    expect(relativniDan('2027-01-05', danes)).toBe('pred 2 dnevoma')
  })
  it('dvojina', () => {
    expect([1, 2, 3, 5, 101, 102].map((n) => dvojina(n, 'a', 'b', 'c', 'd'))).toEqual([
      'a',
      'b',
      'c',
      'd',
      'a',
      'b',
    ])
  })
  it('ura', () => {
    expect(oblikujUro('07:30:00')).toBe('7.30')
    expect(oblikujUro(null)).toBe('')
  })
  it('začetnice in telefon', () => {
    expect(zacetnice('Jan Novak')).toBe('JN')
    expect(zacetnice('Ana')).toBe('A')
    expect(zacetnice('')).toBe('?')
    expect(telefonPovezava('041 123 456')).toBe('tel:041123456')
  })
})
