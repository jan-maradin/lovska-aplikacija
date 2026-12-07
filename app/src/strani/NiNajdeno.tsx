import { Compass } from 'lucide-react'
import { GumbPovezava } from '@/ui/Gumb'
import { PraznoStanje } from '@/ui/Kartica'

export function NiNajdeno() {
  return (
    <PraznoStanje
      ikona={<Compass size={26} />}
      naslov="Te strani ni"
      opis="Povezava je napačna ali pa nimaš dostopa do te vsebine."
      dejanje={<GumbPovezava to="/">Na začetek</GumbPovezava>}
    />
  )
}
