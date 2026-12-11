import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { PloscaTerena, type VsebinaPlosce } from './PloscaTerena'
import type { StanjeGps } from './useGps'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
  // jsdom nima PointerEvent; brez njega fireEvent izgubi clientY
  globalThis.PointerEvent ??= class extends MouseEvent {
    pointerId: number
    constructor(tip: string, init: PointerEventInit = {}) {
      super(tip, init)
      this.pointerId = init.pointerId ?? 0
    }
  } as unknown as typeof PointerEvent
})
afterEach(cleanup)

const sosed = (oznaka: string, razdalja: number, azimut: number) => ({
  stojisce: { id: `s${oznaka}`, oznaka, polozaj: [46, 14] as [number, number] },
  razdalja,
  azimut,
})

function stojisce(razdalja: number | null): VsebinaPlosce {
  return {
    vrsta: 'stojisce',
    oznaka: '5',
    predogled: false,
    nastavljac: 'Ana Test',
    levo: sosed('4', 85, 300),
    desno: sosed('6', 120, 45),
    imeNa: (id) => (id === 's4' ? 'Bor Test' : undefined),
    cilj: { razdalja, smer: razdalja === null ? null : 90 },
  }
}

const gps = (natancnost: number | null): StanjeGps => ({
  polozaj: natancnost === null ? null : { tocka: [46, 14], natancnost, cas: 0 },
  napaka: null,
  podprto: true,
})

function izrisi(vsebina: VsebinaPlosce, g: StanjeGps) {
  const obVisini = vi.fn()
  render(<PloscaTerena vsebina={vsebina} gps={g} obVisini={obVisini} />)
  return { obVisini, rocaj: screen.queryByRole('button', { name: /podrobnosti/ }) }
}

describe('plošča terena', () => {
  it('strnjena kaže soseda in razdaljo, brez imen in stopinj', () => {
    const { obVisini } = izrisi(stojisce(340), gps(8))
    expect(screen.getByText('Tvoje stojišče 5')).toBeInTheDocument()
    expect(screen.getByText('85 m')).toBeInTheDocument()
    expect(screen.getByText('Do stojišča 340 m')).toBeInTheDocument()
    expect(screen.queryByText(/Bor Test/)).not.toBeInTheDocument()
    expect(screen.queryByText(/°/)).not.toBeInTheDocument()
    expect(screen.queryByText(/GPS ±/)).not.toBeInTheDocument()
    expect(obVisini).toHaveBeenCalled()
  })

  it('tap na ročaj razpre podrobnosti in jih znova skrije', () => {
    const { rocaj } = izrisi(stojisce(340), gps(8))
    expect(rocaj).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(rocaj!)
    expect(rocaj).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/Bor Test/)).toBeInTheDocument()
    expect(screen.getByText('Ana Test')).toBeInTheDocument()
    fireEvent.click(rocaj!)
    expect(rocaj).toHaveAttribute('aria-expanded', 'false')
  })

  it('poteg gor razpre, klik po potegu ga ne razveljavi', () => {
    const { rocaj } = izrisi(stojisce(340), gps(8))
    fireEvent.pointerDown(rocaj!, { clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(rocaj!, { clientY: 420, pointerId: 1 })
    expect(rocaj).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(rocaj!)
    expect(rocaj).toHaveAttribute('aria-expanded', 'true')
    fireEvent.pointerDown(rocaj!, { clientY: 420, pointerId: 1 })
    fireEvent.pointerUp(rocaj!, { clientY: 500, pointerId: 1 })
    fireEvent.click(rocaj!)
    expect(rocaj).toHaveAttribute('aria-expanded', 'false')
  })

  it('pri slabem GPS ne trdi, da si na stojišču', () => {
    izrisi(stojisce(10), gps(80))
    expect(screen.queryByText('Si na stojišču')).not.toBeInTheDocument()
    expect(screen.getByText('GPS ±80 m')).toBeInTheDocument()
  })

  it('pri dobrem GPS na stojišču to pove', () => {
    izrisi(stojisce(10), gps(6))
    expect(screen.getByText('Si na stojišču')).toBeInTheDocument()
  })

  it('brez položaja čaka na GPS', () => {
    izrisi(stojisce(null), gps(null))
    expect(screen.getByText('Čakam na GPS …')).toBeInTheDocument()
  })

  it('nerazporejen ima izbiro stojišč brez ročaja', () => {
    const izberi = vi.fn()
    const { rocaj } = izrisi(
      { vrsta: 'nerazporejen', objavljena: true, linija: [{ id: 'a', oznaka: '1' }], izberi },
      gps(8),
    )
    expect(rocaj).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(izberi).toHaveBeenCalledWith('a')
  })
})
