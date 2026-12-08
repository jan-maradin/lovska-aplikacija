// Čista logika udeležbe (brez odjemalca Supabase, da je enostavno testirati).

type Udelezenec = {
  gost_ime: string | null
  profil: { ime: string; priimek: string } | null
}
type ZaStetje = {
  odgovor: string
  zelena_vloga: string | null
  je_gost: boolean | null
  psi?: readonly unknown[]
}

export function imeUdelezenca(u: Udelezenec): string {
  if (u.profil && `${u.profil.ime} ${u.profil.priimek}`.trim())
    return `${u.profil.ime} ${u.profil.priimek}`.trim()
  return u.gost_ime ?? 'Udeleženec'
}

/** Štetje prijav za vodjo: strelci, gonjači, psi, gostje. */
export function prestej(udelezba: readonly ZaStetje[]) {
  const pride = udelezba.filter((u) => u.odgovor === 'pridem')
  return {
    pride: pride.length,
    morda: udelezba.filter((u) => u.odgovor === 'morda').length,
    nePride: udelezba.filter((u) => u.odgovor === 'ne_pridem').length,
    brezOdgovora: udelezba.filter((u) => u.odgovor === 'vabljen').length,
    strelci: pride.filter((u) => !u.zelena_vloga || u.zelena_vloga === 'strelec').length,
    gonjaci: pride.filter((u) => u.zelena_vloga === 'gonjac' || u.zelena_vloga === 'gonjac_z_orozjem').length,
    vodnikiPsov: pride.filter((u) => u.zelena_vloga === 'vodnik_psa').length,
    psi: pride.reduce((s, u) => s + (u.psi?.length ?? 0), 0),
    gostje: pride.filter((u) => u.je_gost).length,
  }
}
