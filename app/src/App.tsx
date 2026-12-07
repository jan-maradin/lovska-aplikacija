import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { NovoGeslo, PozabljenoGeslo } from './auth/Geslo'
import { Prijava } from './auth/Prijava'
import { Registracija } from './auth/Registracija'
import { SejaPonudnik } from './auth/Seja'
import { SamoNeprijavljeni, SamoPrijavljeni } from './auth/Zascita'
import { AktivnaLdPonudnik } from './postavitev/AktivnaLd'
import { Ogrodje } from './postavitev/Ogrodje'
import { Domov } from './strani/Domov'
import { NiNajdeno } from './strani/NiNajdeno'
import { Profil } from './strani/Profil'
import { ObvestilaPonudnik } from './ui/Obvestila'
import { NalaganjeStrani } from './ui/Vrtavka'

// Strani s karto so ločen paket (Leaflet), da je prva stran hitra.
const Lovisce = lazy(() => import('./strani/lovisce/Lovisce'))
const Clani = lazy(() => import('./strani/clani/Clani'))
const Povabilo = lazy(() => import('./strani/clani/Povabilo'))
const Psi = lazy(() => import('./strani/Psi'))

export function App() {
  return (
    <BrowserRouter>
      <ObvestilaPonudnik>
        <SejaPonudnik>
          <AktivnaLdPonudnik>
            <Suspense fallback={<NalaganjeStrani />}>
              <Routes>
                <Route element={<SamoNeprijavljeni />}>
                  <Route path="/prijava" element={<Prijava />} />
                  <Route path="/registracija" element={<Registracija />} />
                  <Route path="/pozabljeno-geslo" element={<PozabljenoGeslo />} />
                </Route>
                <Route path="/novo-geslo" element={<NovoGeslo />} />
                <Route path="/povabilo/:zeton" element={<Povabilo />} />
                <Route element={<SamoPrijavljeni />}>
                  <Route element={<Ogrodje />}>
                    <Route index element={<Domov />} />
                    <Route path="/lovisce" element={<Lovisce />} />
                    <Route path="/clani" element={<Clani />} />
                    <Route path="/psi" element={<Psi />} />
                    <Route path="/profil" element={<Profil />} />
                    <Route path="*" element={<NiNajdeno />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
          </AktivnaLdPonudnik>
        </SejaPonudnik>
      </ObvestilaPonudnik>
    </BrowserRouter>
  )
}
