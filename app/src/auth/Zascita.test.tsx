// Teren mora delati brez signala tudi, ko dostopni žeton poteče: supabase-js ga brez omrežja
// ne more osvežiti in getSession() vrne null, shranjena seja pa ostane v napravi.
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const stanje = vi.hoisted(() => ({ seja: null as object | null, shranjen: null as string | null }))

vi.mock('@/lib/supabase', () => ({ shranjenUporabnik: () => stanje.shranjen }))
vi.mock('./Seja', () => ({
  useSeja: () => ({ seja: stanje.seja, jeAnonimen: false, nalaga: false }),
}))

const { SamoPrijavljeni } = await import('./Zascita')

function izrisi(brezSignala: boolean) {
  return render(
    <MemoryRouter initialEntries={['/teren/1']}>
      <Routes>
        <Route element={<SamoPrijavljeni dovoliGoste brezSignala={brezSignala} />}>
          <Route path="/teren/:id" element={<p>teren</p>} />
        </Route>
        <Route path="/prijava" element={<p>prijava</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(cleanup)

beforeEach(() => {
  stanje.seja = null
  stanje.shranjen = null
})

describe('SamoPrijavljeni brez signala', () => {
  it('teren se odpre s potekom žetona, ko je seja shranjena v napravi', () => {
    stanje.shranjen = 'uid-1'
    izrisi(true)
    expect(screen.getByText('teren')).toBeInTheDocument()
  })

  it('brez shranjene seje (odjava) gre na prijavo', () => {
    izrisi(true)
    expect(screen.getByText('prijava')).toBeInTheDocument()
  })

  it('kontrola: druge strani brez seje vedno na prijavo', () => {
    stanje.shranjen = 'uid-1'
    izrisi(false)
    expect(screen.getByText('prijava')).toBeInTheDocument()
  })

  it('z veljavno sejo se teren odpre', () => {
    stanje.seja = { user: { id: 'uid-1' } }
    izrisi(true)
    expect(screen.getByText('teren')).toBeInTheDocument()
  })
})
