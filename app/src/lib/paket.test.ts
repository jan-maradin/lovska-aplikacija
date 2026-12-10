// Paket lova vsebuje imena in telefone udeležencev: v napravi ne sme ostati dlje, kot je treba.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const shramba = vi.hoisted(() => new Map<string, unknown>())
const rpc = vi.hoisted(() => ({ odgovor: { data: null as unknown, error: null as unknown } }))

vi.mock('idb-keyval', () => ({
  get: async (k: string) => shramba.get(k),
  set: async (k: string, v: unknown) => void shramba.set(k, v),
  del: async (k: string) => void shramba.delete(k),
  delMany: async (ks: string[]) => ks.forEach((k) => shramba.delete(k)),
  entries: async () => [...shramba.entries()],
}))
vi.mock('./supabase', () => ({ supabase: { rpc: async () => rpc.odgovor } }))

const { izbrisiVsePakete, pocistiStarePakete, prenesiPodatke } = await import('./paket')

const paket = (datum: string) => ({ paket: { lov: { datum } }, preneseno: '', ploscic: 0 })

beforeEach(() => {
  shramba.clear()
  shramba.set('druga-nastavitev', 1)
})

describe('hramba paketov', () => {
  it('ob odjavi zbriše vse pakete, drugih ključev ne', async () => {
    shramba.set('paket:a', paket('2026-12-10'))
    shramba.set('paket:b', paket('2026-12-20'))
    await izbrisiVsePakete()
    expect([...shramba.keys()]).toEqual(['druga-nastavitev'])
  })

  it('ob zagonu zbriše pakete lovov, starejših od dveh dni', async () => {
    shramba.set('paket:star', paket('2026-12-07'))
    shramba.set('paket:meja', paket('2026-12-08'))
    shramba.set('paket:danes', paket('2026-12-10'))
    const zbrisanih = await pocistiStarePakete(new Date('2026-12-10T08:00:00'))
    expect(zbrisanih).toBe(1)
    expect(shramba.has('paket:star')).toBe(false)
    expect(shramba.has('paket:meja')).toBe(true)
    expect(shramba.has('paket:danes')).toBe(true)
  })

  it('ko lov ni več viden (dostop potekel), se shranjen paket zbriše', async () => {
    shramba.set('paket:x', paket('2026-12-10'))
    rpc.odgovor = { data: null, error: null }
    await expect(prenesiPodatke('x')).rejects.toThrow()
    expect(shramba.has('paket:x')).toBe(false)
  })

  it('napaka omrežja paketa ne zbriše (brez signala ostane)', async () => {
    shramba.set('paket:x', paket('2026-12-10'))
    rpc.odgovor = { data: null, error: new Error('Failed to fetch') }
    await expect(prenesiPodatke('x')).rejects.toThrow()
    expect(shramba.has('paket:x')).toBe(true)
  })
})
