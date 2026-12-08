// Risanje in urejanje poligonov s Geoman (meja lovišča, revir, območje pogona).
import '@geoman-io/leaflet-geoman-free'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import type { Geometrija } from '@/lib/geo'
import { useKarta } from './Karta'

// Geoman se veže na globalni L in doda map.pm le kartam, ustvarjenim po njegovem nalaganju.
// Karta (Karta.tsx) nastane prej, zato ga po potrebi inicializiramo na obstoječi karti.
function zagotoviGeoman(map: L.Map) {
  if (!map.pm)
    (map as unknown as { pm: unknown }).pm = new (L.PM as unknown as { Map: new (m: L.Map) => unknown }).Map(
      map,
    )
}

type Oblika = 'Polygon' | 'Line'

/**
 * Nariši novo obliko ali uredi obstoječo. Ko uporabnik konča risanje ali premakne oglišče,
 * se pokliče `ob` z novo geometrijo (GeoJSON).
 */
export function Risanje({
  oblika,
  zacetna,
  barva = '#ff6b1a',
  ob,
}: {
  oblika: Oblika
  zacetna?: Geometrija | null
  barva?: string
  ob: (g: Geometrija | null) => void
}) {
  const map = useKarta()
  const obRef = useRef(ob)
  obRef.current = ob

  useEffect(() => {
    zagotoviGeoman(map)
    map.pm.setLang(
      'sl' as never,
      {
        tooltips: {
          firstVertex: 'Klikni za prvo točko',
          continueLine: 'Klikni za naslednjo točko',
          finishLine: 'Klikni zadnjo točko za konec',
          finishPoly: 'Klikni prvo točko, da zaključiš',
        },
      } as never,
    )
    map.pm.setGlobalOptions({
      pathOptions: { color: barva, weight: 3 },
      templineStyle: { color: barva },
      hintlineStyle: { color: barva, dashArray: '5,5' },
    } as never)

    let sloj: L.Layer | null = null
    const poroci = () => {
      if (!sloj) return obRef.current(null)
      const gj = (sloj as L.Polygon).toGeoJSON().geometry as Geometrija
      obRef.current(gj)
    }
    const urejaj = (l: L.Layer) => {
      sloj = l
      ;(l as unknown as { options: { pmIgnore: boolean } }).options.pmIgnore = false
      L.PM.reInitLayer(l)
      ;(l as L.Polygon).pm.enable({ allowSelfIntersection: false })
      l.on('pm:edit pm:vertexremoved', poroci)
    }

    if (zacetna) {
      const g = L.geoJSON(
        zacetna as GeoJSON.GeoJsonObject,
        { style: { color: barva, weight: 3 }, pmIgnore: false } as L.GeoJSONOptions,
      )
      const prvi = g.getLayers()[0]
      if (prvi) {
        prvi.addTo(map)
        urejaj(prvi)
      }
    } else {
      map.pm.enableDraw(oblika, {
        snappable: false,
        finishOn: oblika === 'Line' ? 'dblclick' : undefined,
      } as never)
    }
    const ustvarjeno = (e: { layer: L.Layer }) => {
      map.pm.disableDraw()
      urejaj(e.layer)
      poroci()
    }
    map.on('pm:create', ustvarjeno as never)
    return () => {
      map.off('pm:create', ustvarjeno as never)
      map.pm.disableDraw()
      if (sloj) {
        ;(sloj as L.Polygon).pm?.disable()
        sloj.remove()
      }
    }
  }, [map, oblika, zacetna, barva])

  return null
}
