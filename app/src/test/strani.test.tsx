// Dimni testi strani: vsaka stran se izriše s testnimi podatki brez napake in pokaže ključno vsebino.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { napolni } from './podatki'

vi.mock('@/lib/supabase', () => import('./lazniSupabase'))
vi.mock('virtual:karta', () => ({
  KARTA: {
    meje: [
      [45.85, 14.31],
      [45.9, 14.38],
    ],
    kosi: [],
    vir: 'GURS',
  },
  ORTO16: [],
}))

beforeAll(() => {
  napolni()
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

async function izrisi(pot: string, drevo: ReactNode) {
  const { SejaPonudnik } = await import('@/auth/Seja')
  const { AktivnaLdPonudnik } = await import('@/postavitev/AktivnaLd')
  const { ObvestilaPonudnik } = await import('@/ui/Obvestila')
  const odjemalec = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={odjemalec}>
      <MemoryRouter initialEntries={[pot]}>
        <ObvestilaPonudnik>
          <SejaPonudnik>
            <AktivnaLdPonudnik>{drevo}</AktivnaLdPonudnik>
          </SejaPonudnik>
        </ObvestilaPonudnik>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('strani se izrišejo', () => {
  it('domov s prihajajočim lovom', async () => {
    const { Domov } = await import('@/strani/Domov')
    await izrisi('/', <Domov />)
    expect(await screen.findByText('Skupni lov na prašiča')).toBeInTheDocument()
  })

  it('člani z odprtim povabilom', async () => {
    const { default: Clani } = await import('@/strani/clani/Clani')
    await izrisi('/clani', <Clani />)
    expect(await screen.findByText('Ana Zupan')).toBeInTheDocument()
    expect(screen.getByText('Odprta povabila')).toBeInTheDocument()
  })

  it('psi', async () => {
    const { default: Psi } = await import('@/strani/Psi')
    await izrisi('/psi', <Psi />)
    expect(await screen.findByText('Aron')).toBeInTheDocument()
    expect(screen.getByText('Krvosledec')).toBeInTheDocument()
  })

  it('seznam lovov', async () => {
    const { default: Lovi } = await import('@/strani/lov/Lovi')
    await izrisi('/lovi', <Lovi />)
    expect(await screen.findByText('Skupni lov na prašiča')).toBeInTheDocument()
  })

  it('profil', async () => {
    const { Profil } = await import('@/strani/Profil')
    await izrisi('/profil', <Profil />)
    expect(await screen.findByDisplayValue('Janez')).toBeInTheDocument()
  })

  it('povabilo pred prijavo', async () => {
    const { default: Povabilo } = await import('@/strani/clani/Povabilo')
    await izrisi(
      '/povabilo/abc',
      <Routes>
        <Route path="/povabilo/:zeton" element={<Povabilo />} />
      </Routes>,
    )
    expect(await screen.findByText('Povabilo v LD Testna dolina')).toBeInTheDocument()
  })

  it('povezava za goste pri prijavljenem članu ponudi izbiro namesto pridružitve', async () => {
    const { Pridruzi } = await import('@/strani/gost/Pridruzi')
    const { container } = await izrisi(
      '/pridruzi/abc',
      <Routes>
        <Route path="/pridruzi/:zeton" element={<Pridruzi />} />
      </Routes>,
    )
    const stran = within(container)
    expect(await stran.findByText(/Prijavljen si kot/)).toBeInTheDocument()
    expect(stran.getByText('Odjavi se in nadaljuj kot gost')).toBeInTheDocument()
    expect(stran.queryByText('Pridruži se')).not.toBeInTheDocument()
  })

  describe('lov', () => {
    async function lov(pot: string, otrok: ReactNode, podpot: string) {
      const { default: Lov } = await import('@/strani/lov/Lov')
      await izrisi(
        `/lov/lov-1${pot}`,
        <Routes>
          <Route path="/lov/:id" element={<Lov />}>
            <Route path={podpot} element={otrok} />
          </Route>
        </Routes>,
      )
    }

    it('pregled: moje mesto, prijava, pravila, števci', async () => {
      const { default: Pregled } = await import('@/strani/lov/Pregled')
      await lov('', <Pregled />, '')
      expect(await screen.findByText('Moje mesto')).toBeInTheDocument()
      expect(screen.getByText('Moja prijava')).toBeInTheDocument()
      expect(screen.getByText('Streljamo prašiča.')).toBeInTheDocument()
      expect(screen.getByText('Strelci')).toBeInTheDocument()
    })

    it('udeleženci z gostom', async () => {
      const { default: Udelezenci } = await import('@/strani/lov/Udelezenci')
      await lov('/udelezenci', <Udelezenci />, 'udelezenci')
      expect(await screen.findByText('Gašper Gost')).toBeInTheDocument()
      expect(screen.getByText('Pridejo')).toBeInTheDocument()
    })

    it('razporeditev za vodjo', async () => {
      const { default: Razporeditev } = await import('@/strani/lov/Razporeditev')
      await lov('/razporeditev', <Razporeditev />, 'razporeditev')
      expect(await screen.findByText('Stojišča')).toBeInTheDocument()
      expect(screen.getByText('Žreb')).toBeInTheDocument()
      // gonjač z vrisano potjo pokaže njeno dolžino namesto gumba »Pot«
      expect(await screen.findByTitle(/Pot: \d/)).toBeInTheDocument()
    })

    it('zbor s kontrolnim seznamom', async () => {
      const { default: Zbor } = await import('@/strani/lov/Zbor')
      await lov('/zbor', <Zbor />, 'zbor')
      expect(await screen.findByText('Kontrolni seznam vodje')).toBeInTheDocument()
      expect(screen.getByText('Razkuževanje urejeno')).toBeInTheDocument()
    })

    it('odstrel', async () => {
      const { default: Odstrel } = await import('@/strani/lov/Odstrel')
      await lov('/odstrel', <Odstrel />, 'odstrel')
      expect(await screen.findByText('Zbir odstrela')).toBeInTheDocument()
    })

    it('poročilo', async () => {
      const { default: Porocilo } = await import('@/strani/lov/Porocilo')
      await lov('/porocilo', <Porocilo />, 'porocilo')
      expect(await screen.findByText(/Udeleženci \(/)).toBeInTheDocument()
      expect(screen.getByText('Potrdi poročilo')).toBeInTheDocument()
    })
  })
})
