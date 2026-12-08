// Vsebina 3D pogleda (brez odvisnosti od three, da jo strani gradijo poceni).
import type { LatLng } from '@/lib/geo'

export type Tocka3D = {
  id: string
  polozaj: LatLng
  besedilo: string
  /** barva pina; privzeto temna kot stojišča */
  barva?: string
  /** poudarjeno (npr. moje stojišče): večje */
  poudarjeno?: boolean
  /** zastavica namesto besedila (zbor) */
  zastava?: boolean
}
export type Crta3D = { tocke: LatLng[]; barva: string; debelina?: number; poudarjeno?: boolean }
export type Obmocje3D = { obroc: LatLng[]; barva: string }

export type Sloji3D = {
  tocke: Tocka3D[]
  crte: Crta3D[]
  obmocja: Obmocje3D[]
  /** Točke, ki morajo biti v začetnem pogledu (sicer vse točke in črte). */
  fokus?: LatLng[]
}

export const BARVE_3D = {
  stojisce: '#1d2320',
  jaz: '#e0362f',
  levo: '#1f6fd1',
  desno: '#7b3fc4',
  zbor: '#1d7a3e',
  gonja: '#ff6b1a',
  vodnikPsa: '#a0521c',
  meja: '#ffffff',
} as const
