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
const Lovi = lazy(() => import('./strani/lov/Lovi'))
const NovLov = lazy(() => import('./strani/lov/NovLov'))
const Lov = lazy(() => import('./strani/lov/Lov'))
const PregledLova = lazy(() => import('./strani/lov/Pregled'))
const Pogoni = lazy(() => import('./strani/lov/Pogoni'))
const Udelezenci = lazy(() => import('./strani/lov/Udelezenci'))
const Razporeditev = lazy(() => import('./strani/lov/Razporeditev'))
const Zbor = lazy(() => import('./strani/lov/Zbor'))
const Prisotnost = lazy(() => import('./strani/lov/Prisotnost'))
const Teren = lazy(() => import('./teren/Teren'))
const KartaLova = lazy(() => import('./strani/lov/KartaLova'))
const Odstrel = lazy(() => import('./strani/lov/Odstrel'))
const Porocilo = lazy(() => import('./strani/lov/Porocilo'))
const GostDomov = lazy(() => import('./strani/gost/GostDomov'))
const Pridruzi = lazy(() => import('./strani/gost/Pridruzi').then((m) => ({ default: m.Pridruzi })))
const Prevzem = lazy(() => import('./strani/gost/Pridruzi').then((m) => ({ default: m.Prevzem })))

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
                <Route path="/pridruzi/:zeton" element={<Pridruzi />} />
                <Route path="/prevzem/:zeton" element={<Prevzem />} />
                {/* teren dela tudi s poteklim žetonom brez signala (paket je v napravi) */}
                <Route element={<SamoPrijavljeni dovoliGoste brezSignala />}>
                  <Route path="/teren/:id" element={<Teren />} />
                </Route>
                <Route element={<SamoPrijavljeni dovoliGoste />}>
                  <Route element={<Ogrodje />}>
                    <Route path="/gost" element={<GostDomov />} />
                    <Route path="/prisotnost/:zeton" element={<Prisotnost />} />
                    <Route path="/lov/:id" element={<Lov />}>
                      <Route index element={<PregledLova />} />
                      <Route path="pogoni" element={<Pogoni />} />
                      <Route path="udelezenci" element={<Udelezenci />} />
                      <Route path="razporeditev" element={<Razporeditev />} />
                      <Route path="zbor" element={<Zbor />} />
                      <Route path="karta" element={<KartaLova />} />
                      <Route path="odstrel" element={<Odstrel />} />
                      <Route path="porocilo" element={<Porocilo />} />
                    </Route>
                  </Route>
                </Route>
                <Route element={<SamoPrijavljeni />}>
                  <Route element={<Ogrodje />}>
                    <Route index element={<Domov />} />
                    <Route path="/lovisce" element={<Lovisce />} />
                    <Route path="/lovi" element={<Lovi />} />
                    <Route path="/lovi/nov" element={<NovLov />} />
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
