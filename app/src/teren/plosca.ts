/** Nad tem (v metrih) je GPS preslab, da bi lovcu rekli, da je na cilju. */
export const PRAG_NATANCNOSTI = 30

/** Poteg ročaja plošče, krajši od tega (v px), je tap, ne poteg. */
export const PRAG_POTEGA = 30

export type StanjeNavigacije =
  /** Ni položaja: pokaži napako GPS ali čakanje. */
  | { vrsta: 'brez' }
  /** Na cilju in GPS je dovolj natančen. */
  | { vrsta: 'prispel' }
  /** Do cilja; `slabGps` je natančnost v m, kadar je preslaba (sicer null). */
  | { vrsta: 'pot'; razdalja: number; slabGps: number | null }

/**
 * Kaj pokaže vrstica navigacije. Pri slabem GPS nikoli ne reče »na cilju«,
 * ker bi lovec lahko stal napačno (varnost strelnih linij).
 */
export function stanjeNavigacije(
  razdaljaM: number | null,
  natancnostM: number | null,
  prihod = 20,
): StanjeNavigacije {
  if (razdaljaM === null || natancnostM === null || !Number.isFinite(razdaljaM)) return { vrsta: 'brez' }
  const slabGps = natancnostM > PRAG_NATANCNOSTI ? Math.round(natancnostM) : null
  if (razdaljaM <= prihod && slabGps === null) return { vrsta: 'prispel' }
  return { vrsta: 'pot', razdalja: razdaljaM, slabGps }
}

/** Poteg ročaja: gor razpre (true), dol strne (false), kratek premik ni poteg (null). */
export function odlocitevPotega(dy: number): boolean | null {
  if (dy < -PRAG_POTEGA) return true
  if (dy > PRAG_POTEGA) return false
  return null
}
