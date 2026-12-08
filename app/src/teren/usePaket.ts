import { useCallback, useEffect, useState } from 'react'
import { PodlagaKarte, MEJE_KARTE } from '@/karta/podlaga'
import { prenesiKarto, prenesiPodatke, preberiPaket, type ShranjenPaket } from '@/lib/paket'
import L from 'leaflet'

export type StanjePrenosa =
  | { faza: 'mirovanje' }
  | { faza: 'podatki' }
  | { faza: 'karta'; opravljeno: number; vseh: number }
  | { faza: 'napaka'; napaka: unknown }

/** Paket lova: prebere shranjenega, ob signalu osveži podatke; prenos karte na zahtevo. */
export function usePaket(lov: string) {
  const [shranjen, nastaviShranjen] = useState<ShranjenPaket | null | undefined>(undefined)
  const [prenos, nastaviPrenos] = useState<StanjePrenosa>({ faza: 'mirovanje' })

  useEffect(() => {
    let ziv = true
    preberiPaket(lov)
      // brez IndexedDB (zasebni način) ni shranjenega paketa; aplikacija dela naprej s signalom
      .catch(() => undefined)
      .then((p) => {
        if (!ziv) return
        nastaviShranjen(p ?? null)
        // ob signalu tiho osveži podatke (razporeditev se lahko spremeni po žrebu)
        if (navigator.onLine)
          prenesiPodatke(lov, p?.ploscic ?? 0)
            .then((nov) => ziv && nastaviShranjen(nov))
            .catch(() => undefined)
      })
    return () => {
      ziv = false
    }
  }, [lov])

  const prenesi = useCallback(async () => {
    try {
      nastaviPrenos({ faza: 'podatki' })
      const prvi = await prenesiPodatke(lov)
      const meja = prvi.paket.lovisce?.meja
      const okvir = meja
        ? L.geoJSON(meja as GeoJSON.GeoJsonObject)
            .getBounds()
            .pad(0.05)
        : MEJE_KARTE
      const urlji = PodlagaKarte.vsiUrlji(okvir)
      nastaviPrenos({ faza: 'karta', opravljeno: 0, vseh: urlji.length })
      const ploscic = await prenesiKarto(urlji, (opravljeno, vseh) =>
        nastaviPrenos({ faza: 'karta', opravljeno, vseh }),
      )
      const koncni = await prenesiPodatke(lov, ploscic)
      nastaviShranjen(koncni)
      nastaviPrenos({ faza: 'mirovanje' })
      return koncni
    } catch (napaka) {
      nastaviPrenos({ faza: 'napaka', napaka })
      throw napaka
    }
  }, [lov])

  return { shranjen, prenos, prenesi }
}
