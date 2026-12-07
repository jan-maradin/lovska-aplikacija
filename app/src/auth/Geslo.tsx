import { MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo, PraznoStanje } from '@/ui/Kartica'
import { Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'
import { PostavitevPrijave } from './PostavitevPrijave'

export function PozabljenoGeslo() {
  const [email, nastaviEmail] = useState('')
  const [poslano, nastaviPoslano] = useState(false)
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [nalaga, nastaviNalaganje] = useState(false)

  async function poslji(e: FormEvent) {
    e.preventDefault()
    nastaviNalaganje(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/novo-geslo`,
    })
    nastaviNalaganje(false)
    if (error) return nastaviNapako(sporociloNapake(error))
    nastaviPoslano(true)
  }

  return (
    <PostavitevPrijave
      naslov="Pozabljeno geslo"
      podnaslov="Poslali ti bomo povezavo za nastavitev novega gesla."
      noga={
        <Link to="/prijava" className="font-semibold text-besedilo hover:underline">
          Nazaj na prijavo
        </Link>
      }
    >
      {poslano ? (
        <PraznoStanje
          ikona={<MailCheck size={26} />}
          naslov="Preveri e-pošto"
          opis={`Povezava je na poti na ${email}.`}
        />
      ) : (
        <form onSubmit={poslji} className="space-y-4">
          {napaka && <Opozorilo>{napaka}</Opozorilo>}
          <Vnos
            oznaka="E-naslov"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => nastaviEmail(e.target.value)}
            obvezno
          />
          <Gumb type="submit" polna velikost="lg" nalaga={nalaga} disabled={!email}>
            Pošlji povezavo
          </Gumb>
        </form>
      )}
    </PostavitevPrijave>
  )
}

export function NovoGeslo() {
  const [geslo, nastaviGeslo] = useState('')
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [nalaga, nastaviNalaganje] = useState(false)
  const navigiraj = useNavigate()
  const obvestila = useObvestila()

  async function poslji(e: FormEvent) {
    e.preventDefault()
    if (geslo.length < 8) return nastaviNapako('Geslo naj ima vsaj 8 znakov.')
    nastaviNalaganje(true)
    const { error } = await supabase.auth.updateUser({ password: geslo })
    nastaviNalaganje(false)
    if (error) return nastaviNapako(sporociloNapake(error))
    obvestila.uspeh('Geslo je spremenjeno.')
    navigiraj('/', { replace: true })
  }

  return (
    <PostavitevPrijave naslov="Novo geslo">
      <form onSubmit={poslji} className="space-y-4">
        {napaka && <Opozorilo>{napaka}</Opozorilo>}
        <Vnos
          oznaka="Novo geslo"
          type="password"
          autoComplete="new-password"
          value={geslo}
          onChange={(e) => nastaviGeslo(e.target.value)}
          namig="Vsaj 8 znakov."
          obvezno
        />
        <Gumb type="submit" polna velikost="lg" nalaga={nalaga}>
          Shrani geslo
        </Gumb>
      </form>
    </PostavitevPrijave>
  )
}
