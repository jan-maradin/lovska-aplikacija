import { useEffect, useState } from 'react'
import type { LatLng } from '@/lib/geo'

export type Polozaj = { tocka: LatLng; natancnost: number; cas: number }
export type StanjeGps = { polozaj: Polozaj | null; napaka: string | null; podprto: boolean }

/** Spremlja položaj (GPS deluje brez mobilnega signala). */
export function useGps(omogoceno = true): StanjeGps {
  const podprto = typeof navigator !== 'undefined' && 'geolocation' in navigator
  const [polozaj, nastaviPolozaj] = useState<Polozaj | null>(null)
  const [napaka, nastaviNapako] = useState<string | null>(null)
  useEffect(() => {
    if (!omogoceno || !podprto) return
    const id = navigator.geolocation.watchPosition(
      (p) => {
        nastaviNapako(null)
        nastaviPolozaj({
          tocka: [p.coords.latitude, p.coords.longitude],
          natancnost: p.coords.accuracy,
          cas: p.timestamp,
        })
      },
      (e) =>
        nastaviNapako(
          e.code === e.PERMISSION_DENIED
            ? 'Dovoli dostop do lokacije v nastavitvah brskalnika.'
            : 'GPS ni na voljo.',
        ),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [omogoceno, podprto])
  return { polozaj, napaka, podprto }
}

export type StanjeOdmika = { naStojiscu: boolean; odmik: number | null; opozorilo: boolean }

/**
 * Opozorilo ob odmiku: ko je lovec enkrat na stojišču (< prihod m) in se nato oddalji (> odmik m),
 * telefon zavibrira. Ponovi se, ko se vrne in znova odmakne.
 */
export function odmikOdStojisca(
  prejsnje: StanjeOdmika,
  razdaljaM: number | null,
  pragi = { prihod: 20, odmik: 40 },
): StanjeOdmika {
  if (razdaljaM === null) return { ...prejsnje, odmik: null }
  if (razdaljaM <= pragi.prihod) return { naStojiscu: true, odmik: razdaljaM, opozorilo: false }
  if (prejsnje.naStojiscu && razdaljaM > pragi.odmik)
    return { naStojiscu: true, odmik: razdaljaM, opozorilo: true }
  return { ...prejsnje, odmik: razdaljaM }
}
