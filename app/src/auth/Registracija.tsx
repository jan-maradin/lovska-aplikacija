import { MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { Gumb } from '@/ui/Gumb'
import { Opozorilo, PraznoStanje } from '@/ui/Kartica'
import { Vnos } from '@/ui/Polja'
import { PostavitevPrijave } from './PostavitevPrijave'

export function Registracija() {
  const [p, nastavi] = useState({ ime: '', priimek: '', telefon: '', email: '', geslo: '' })
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [nalaga, nastaviNalaganje] = useState(false)
  const [preveriPosto, nastaviPreveriPosto] = useState(false)
  const navigiraj = useNavigate()
  const lokacija = useLocation()
  const naprej = (lokacija.state as { naprej?: string } | null)?.naprej ?? '/'
  const spremeni = (k: keyof typeof p) => (e: { target: { value: string } }) =>
    nastavi({ ...p, [k]: e.target.value })

  async function poslji(e: FormEvent) {
    e.preventDefault()
    nastaviNapako(null)
    if (p.geslo.length < 8) return nastaviNapako('Geslo naj ima vsaj 8 znakov.')
    nastaviNalaganje(true)
    const { data, error } = await supabase.auth.signUp({
      email: p.email.trim(),
      password: p.geslo,
      options: {
        data: { ime: p.ime.trim(), priimek: p.priimek.trim(), telefon: p.telefon.trim() },
        emailRedirectTo: `${window.location.origin}${naprej}`,
      },
    })
    nastaviNalaganje(false)
    if (error) return nastaviNapako(sporociloNapake(error))
    if (data.session) navigiraj(naprej, { replace: true })
    else nastaviPreveriPosto(true)
  }

  if (preveriPosto)
    return (
      <PostavitevPrijave naslov="Skoraj končano">
        <PraznoStanje
          ikona={<MailCheck size={26} />}
          naslov="Preveri e-pošto"
          opis={`Na ${p.email} smo poslali povezavo za potrditev računa. Ko jo odpreš, si prijavljen.`}
          dejanje={
            <Link to="/prijava" className="text-sm font-semibold underline">
              Nazaj na prijavo
            </Link>
          }
        />
      </PostavitevPrijave>
    )

  return (
    <PostavitevPrijave
      naslov="Nov račun"
      podnaslov="Račun potrebujejo člani lovske družine. Telefon vidijo samo člani tvoje LD in udeleženci istega lova."
      noga={
        <>
          Že imaš račun?{' '}
          <Link
            to="/prijava"
            state={lokacija.state}
            className="font-semibold text-besedilo underline-offset-2 hover:underline"
          >
            Prijava
          </Link>
        </>
      }
    >
      <form onSubmit={poslji} className="space-y-4">
        {napaka && <Opozorilo>{napaka}</Opozorilo>}
        <div className="grid grid-cols-2 gap-3">
          <Vnos oznaka="Ime" autoComplete="given-name" value={p.ime} onChange={spremeni('ime')} obvezno />
          <Vnos
            oznaka="Priimek"
            autoComplete="family-name"
            value={p.priimek}
            onChange={spremeni('priimek')}
            obvezno
          />
        </div>
        <Vnos
          oznaka="Telefon"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="041 123 456"
          value={p.telefon}
          onChange={spremeni('telefon')}
          namig="Za klic na dan lova."
        />
        <Vnos
          oznaka="E-naslov"
          type="email"
          autoComplete="email"
          value={p.email}
          onChange={spremeni('email')}
          obvezno
        />
        <Vnos
          oznaka="Geslo"
          type="password"
          autoComplete="new-password"
          value={p.geslo}
          onChange={spremeni('geslo')}
          namig="Vsaj 8 znakov."
          obvezno
        />
        <Gumb type="submit" polna velikost="lg" nalaga={nalaga}>
          Ustvari račun
        </Gumb>
      </form>
    </PostavitevPrijave>
  )
}
