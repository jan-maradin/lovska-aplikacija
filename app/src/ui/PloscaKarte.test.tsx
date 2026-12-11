import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { StranSKarto } from './PloscaKarte'

beforeAll(() => {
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

function izrisi() {
  render(
    <StranSKarto
      karta={<div>karta</div>}
      povzetek={<span>Povzetek</span>}
      glava={<span>Glava</span>}
      plosca={<span>Seznam</span>}
    />,
  )
  return screen.getByRole('button', { name: /ploščo/ })
}

const vidno = (besedilo: string) => !screen.getByText(besedilo).parentElement!.className.includes('hidden')

describe('plošča ob karti', () => {
  it('tap skrije ploščo do povzetka in jo znova pokaže', () => {
    const rocaj = izrisi()
    expect(rocaj).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByText('Povzetek')).not.toBeInTheDocument()
    fireEvent.click(rocaj)
    expect(rocaj).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Povzetek')).toBeInTheDocument()
    expect(vidno('Glava')).toBe(false)
    expect(vidno('Seznam')).toBe(false)
    fireEvent.click(rocaj)
    expect(vidno('Glava')).toBe(true)
  })

  it('poteg dol skrije, poteg gor razširi', () => {
    const rocaj = izrisi()
    fireEvent.pointerDown(rocaj, { clientY: 400 })
    fireEvent.pointerUp(rocaj, { clientY: 480 })
    fireEvent.click(rocaj)
    expect(rocaj).toHaveAttribute('aria-expanded', 'false')
    fireEvent.pointerDown(rocaj, { clientY: 480 })
    fireEvent.pointerUp(rocaj, { clientY: 400 })
    expect(rocaj).toHaveAttribute('aria-expanded', 'true')
    expect(rocaj.closest('aside')!.className).toContain('max-h-[55%]')
    fireEvent.pointerDown(rocaj, { clientY: 480 })
    fireEvent.pointerUp(rocaj, { clientY: 400 })
    expect(rocaj.closest('aside')!.className).toContain('max-h-[85%]')
  })
})
