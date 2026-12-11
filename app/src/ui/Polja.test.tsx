import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VnosGesla } from './Polja'

describe('VnosGesla', () => {
  it('preklopi vidnost gesla in ne odda obrazca', () => {
    const oddaj = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    render(
      <form onSubmit={oddaj}>
        <VnosGesla oznaka="Geslo" type="email" autoComplete="new-password" defaultValue="skrivnost" />
      </form>,
    )
    const polje = screen.getByLabelText('Geslo')
    expect(polje).toHaveAttribute('type', 'password')
    expect(polje).toHaveAttribute('autocomplete', 'new-password')

    fireEvent.click(screen.getByRole('button', { name: 'Pokaži geslo' }))
    expect(polje).toHaveAttribute('type', 'text')
    const gumb = screen.getByRole('button', { name: 'Skrij geslo' })
    expect(gumb).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(gumb)
    expect(polje).toHaveAttribute('type', 'password')
    expect(oddaj).not.toHaveBeenCalled()
  })
})
