import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo } from '@/ui/Kartica'
import { Vnos } from '@/ui/Polja'
import { PostavitevPrijave } from './PostavitevPrijave'

export function Prijava() {
  const [email, nastaviEmail] = useState('')
  const [geslo, nastaviGeslo] = useState('')
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [nalaga, nastaviNalaganje] = useState(false)
  const navigiraj = useNavigate()
  const lokacija = useLocation()
  const naprej = (lokacija.state as { naprej?: string } | null)?.naprej ?? '/'

  async function poslji(e: FormEvent) {
    e.preventDefault()
    nastaviNapako(null)
    nastaviNalaganje(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: geslo })
    nastaviNalaganje(false)
    if (error) return nastaviNapako(sporociloNapake(error))
    navigiraj(naprej, { replace: true })
  }

  return (
    <PostavitevPrijave
      naslov="Prijava"
      podnaslov="Za člane lovske družine. Gostje in gonjači se pridružijo s povezavo vodje lova."
      noga={
        <>
          Še nimaš računa?{' '}
          <Link
            to="/registracija"
            state={lokacija.state}
            className="font-semibold text-besedilo underline-offset-2 hover:underline"
          >
            Registracija
          </Link>
        </>
      }
    >
      <form onSubmit={poslji} className="space-y-4" noValidate>
        {napaka && <Opozorilo>{napaka}</Opozorilo>}
        <Vnos
          oznaka="E-naslov"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => nastaviEmail(e.target.value)}
          obvezno
        />
        <Vnos
          oznaka="Geslo"
          dodatek={
            <Link to="/pozabljeno-geslo" className="text-[13px] font-semibold text-sivo hover:text-besedilo">
              Pozabljeno geslo?
            </Link>
          }
          type="password"
          autoComplete="current-password"
          value={geslo}
          onChange={(e) => nastaviGeslo(e.target.value)}
          obvezno
        />
        <Gumb type="submit" polna velikost="lg" nalaga={nalaga} disabled={!email || !geslo}>
          Prijava
        </Gumb>
      </form>
    </PostavitevPrijave>
  )
}
