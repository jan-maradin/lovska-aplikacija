import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useSeja } from '@/auth/Seja'
import { polnoIme, VLOGA_LD } from '@/lib/besedila'
import { sporociloNapake } from '@/lib/napake'
import { supabase } from '@/lib/supabase'
import { useAktivnaLd } from '@/postavitev/AktivnaLd'
import { Avatar } from '@/ui/Avatar'
import { GlavaStrani } from '@/ui/Glava'
import { Gumb } from '@/ui/Gumb'
import { Kartica, KarticaGlava, Opozorilo, Znacka } from '@/ui/Kartica'
import { Vnos } from '@/ui/Polja'
import { useObvestila } from '@/ui/Obvestila'

export function Profil() {
  const { profil, uporabnik, odjava } = useSeja()
  const { clanstva } = useAktivnaLd()
  const odjemalec = useQueryClient()
  const obvestila = useObvestila()
  const [p, nastavi] = useState({ ime: '', priimek: '', telefon: '' })

  useEffect(() => {
    if (profil) nastavi({ ime: profil.ime, priimek: profil.priimek, telefon: profil.telefon ?? '' })
  }, [profil])

  const shrani = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('profil')
        .update({ ime: p.ime.trim(), priimek: p.priimek.trim(), telefon: p.telefon.trim() || null })
        .eq('id', uporabnik!.id)
      if (error) throw error
    },
    onSuccess: () => {
      odjemalec.invalidateQueries({ queryKey: ['profil'] })
      obvestila.uspeh('Profil je shranjen.')
    },
  })

  const spremenjeno =
    !!profil && (p.ime !== profil.ime || p.priimek !== profil.priimek || p.telefon !== (profil.telefon ?? ''))

  function poslji(e: FormEvent) {
    e.preventDefault()
    shrani.mutate()
  }

  return (
    <>
      <GlavaStrani naslov="Moj profil" />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Kartica>
          <KarticaGlava
            naslov="Osebni podatki"
            opis="Ime in telefon vidijo člani tvojih družin in udeleženci istega lova."
          />
          <form onSubmit={poslji} className="space-y-4 p-4 sm:p-5">
            {shrani.error && <Opozorilo>{sporociloNapake(shrani.error)}</Opozorilo>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Vnos
                oznaka="Ime"
                value={p.ime}
                onChange={(e) => nastavi({ ...p, ime: e.target.value })}
                autoComplete="given-name"
              />
              <Vnos
                oznaka="Priimek"
                value={p.priimek}
                onChange={(e) => nastavi({ ...p, priimek: e.target.value })}
                autoComplete="family-name"
              />
            </div>
            <Vnos
              oznaka="Telefon"
              type="tel"
              value={p.telefon}
              onChange={(e) => nastavi({ ...p, telefon: e.target.value })}
              autoComplete="tel"
            />
            <Vnos
              oznaka="E-naslov"
              value={uporabnik?.email ?? ''}
              disabled
              namig="E-naslova ni mogoče spremeniti."
            />
            <div className="flex justify-end">
              <Gumb type="submit" nalaga={shrani.isPending} disabled={!spremenjeno}>
                Shrani
              </Gumb>
            </div>
          </form>
        </Kartica>
        <div className="space-y-5">
          <Kartica className="p-5">
            <div className="flex items-center gap-3">
              <Avatar ime={polnoIme(profil)} velikost={52} />
              <div className="min-w-0">
                <div className="truncate text-lg font-bold">{polnoIme(profil)}</div>
                <div className="truncate text-sm text-sivo">{uporabnik?.email}</div>
              </div>
            </div>
            {clanstva.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-rob/60 pt-4">
                {clanstva.map((c) => (
                  <li key={c.ld_id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{c.lovska_druzina.ime}</span>
                    <span className="flex flex-wrap gap-1">
                      {c.vloge.map((v) => (
                        <Znacka key={v} ton={v === 'skrbnik' || v === 'gospodar' ? 'zelena' : 'nevtralna'}>
                          {VLOGA_LD[v]}
                        </Znacka>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Kartica>
          <Gumb vrsta="sekundarni" polna ikona={<LogOut size={18} />} onClick={odjava}>
            Odjava
          </Gumb>
        </div>
      </div>
    </>
  )
}
