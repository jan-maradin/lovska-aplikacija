import { describe, expect, it } from 'vitest'
import { IME_PREDPOMNILNIKA_KARTE, jeVeljavnaPloscica, uskladiSPredpomnilnikom } from './predpomnilnikKarte'

// Node 16 nima globalnega Response/Headers; funkcija bere le ok in content-type.
const odgovor = (status: number, vrsta?: string) => ({
  ok: status >= 200 && status < 300,
  headers: { get: (ime: string) => (ime === 'content-type' ? (vrsta ?? null) : null) } as Headers,
})

describe('jeVeljavnaPloscica', () => {
  it('sprejme slike, plastnice (JS), višinski model (JSON, besedilo)', () => {
    expect(jeVeljavnaPloscica(odgovor(200, 'image/jpeg'))).toBe(true)
    expect(jeVeljavnaPloscica(odgovor(200, 'image/png'))).toBe(true)
    expect(jeVeljavnaPloscica(odgovor(200, 'text/javascript; charset=utf-8'))).toBe(true)
    expect(jeVeljavnaPloscica(odgovor(200, 'application/json'))).toBe(true)
    expect(jeVeljavnaPloscica(odgovor(200, 'text/plain; charset=utf-8'))).toBe(true)
  })
  it('zavrne index.html s statusom 200 (usmerjanje SPA za manjkajočo datoteko)', () => {
    expect(jeVeljavnaPloscica(odgovor(200, 'text/html; charset=utf-8'))).toBe(false)
  })
  it('zavrne napake in odgovore brez vrste', () => {
    expect(jeVeljavnaPloscica(odgovor(404, 'image/jpeg'))).toBe(false)
    expect(jeVeljavnaPloscica(odgovor(200))).toBe(false)
  })
})

describe('uskladiSPredpomnilnikom', () => {
  it('paket iz trenutnega predpomnilnika ostane nespremenjen', () => {
    const p = { ploscic: 120, predpomnilnik: IME_PREDPOMNILNIKA_KARTE }
    expect(uskladiSPredpomnilnikom(p)).toBe(p)
  })
  it('paket iz starega predpomnilnika ali brez oznake zahteva nov prenos karte', () => {
    expect(uskladiSPredpomnilnikom({ ploscic: 120, predpomnilnik: 'karta-v0' }).ploscic).toBe(0)
    expect(uskladiSPredpomnilnikom({ ploscic: 120 })).toEqual({
      ploscic: 0,
      predpomnilnik: IME_PREDPOMNILNIKA_KARTE,
    })
  })
})
