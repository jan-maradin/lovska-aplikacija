import { describe, expect, it } from 'vitest'
import { imeUdelezenca, prestej } from './lov'

describe('prestej', () => {
  it('šteje samo tiste, ki pridejo, po vlogah; psi in gostje', () => {
    const u = [
      { odgovor: 'pridem', zelena_vloga: 'strelec', je_gost: false, psi: [{}] },
      { odgovor: 'pridem', zelena_vloga: null, je_gost: true, psi: [] },
      { odgovor: 'pridem', zelena_vloga: 'gonjac', je_gost: true, psi: [] },
      { odgovor: 'pridem', zelena_vloga: 'vodnik_psa', je_gost: false, psi: [{}, {}] },
      { odgovor: 'morda', zelena_vloga: 'strelec', je_gost: false, psi: [{}] },
      { odgovor: 'ne_pridem', zelena_vloga: 'strelec', je_gost: false, psi: [] },
      { odgovor: 'vabljen', zelena_vloga: null, je_gost: false, psi: [] },
    ] as never[]
    expect(prestej(u)).toEqual({
      pride: 4,
      morda: 1,
      nePride: 1,
      brezOdgovora: 1,
      strelci: 2,
      gonjaci: 1,
      vodnikiPsov: 1,
      psi: 3,
      gostje: 2,
    })
  })
})

describe('imeUdelezenca', () => {
  it('ime iz profila ali ime gosta', () => {
    expect(
      imeUdelezenca({ profil: { id: 'x', ime: 'Ana', priimek: 'Zupan', telefon: null }, gost_ime: null }),
    ).toBe('Ana Zupan')
    expect(imeUdelezenca({ profil: null, gost_ime: 'Gost' })).toBe('Gost')
    expect(
      imeUdelezenca({ profil: { id: 'x', ime: '', priimek: '', telefon: null }, gost_ime: 'Gašper' }),
    ).toBe('Gašper')
  })
})
