import { describe, expect, it } from 'vitest'
import { odlocitevPotega } from '@/ui/poteg'
import { stanjeNavigacije } from './plosca'

describe('stanje navigacije', () => {
  it('brez položaja ne ugiba razdalje', () => {
    expect(stanjeNavigacije(null, null)).toEqual({ vrsta: 'brez' })
    expect(stanjeNavigacije(null, 5)).toEqual({ vrsta: 'brez' })
  })
  it('blizu z dobrim GPS je na cilju', () => {
    expect(stanjeNavigacije(12, 8)).toEqual({ vrsta: 'prispel' })
    expect(stanjeNavigacije(20, 30)).toEqual({ vrsta: 'prispel' })
  })
  it('blizu s slabim GPS ni na cilju in pokaže natančnost', () => {
    expect(stanjeNavigacije(12, 80.4)).toEqual({ vrsta: 'pot', razdalja: 12, slabGps: 80 })
  })
  it('daleč z dobrim GPS ne kaže natančnosti', () => {
    expect(stanjeNavigacije(340, 10)).toEqual({ vrsta: 'pot', razdalja: 340, slabGps: null })
  })
  it('upošteva drug prag prihoda (pot gonjača)', () => {
    expect(stanjeNavigacije(25, 5, 30)).toEqual({ vrsta: 'prispel' })
  })
})

describe('poteg ročaja', () => {
  it('gor razpre, dol strne', () => {
    expect(odlocitevPotega(-60)).toBe(true)
    expect(odlocitevPotega(45)).toBe(false)
  })
  it('kratek premik je tap', () => {
    expect(odlocitevPotega(-10)).toBeNull()
    expect(odlocitevPotega(30)).toBeNull()
  })
})
