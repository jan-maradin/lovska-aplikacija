/** Nad tem (v metrih) je GPS preslab, da bi lovcu rekli, da je na cilju. */
export const PRAG_NATANCNOSTI = 30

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
