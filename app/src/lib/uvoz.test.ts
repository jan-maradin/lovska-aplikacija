import { describe, expect, it } from 'vitest'
import { NapakaUvoza, preberiObmocje } from './uvoz'

describe('uvoz meje', () => {
  it('GeoJSON Polygon se zapre in postane MultiPolygon', () => {
    const g = preberiObmocje(
      'meja.geojson',
      JSON.stringify({
        type: 'Polygon',
        coordinates: [
          [
            [14, 45],
            [14.1, 45],
            [14.1, 45.1],
          ],
        ],
      }),
    )
    expect(g.type).toBe('MultiPolygon')
    expect(g.coordinates[0]![0]).toHaveLength(4)
  })
  it('FeatureCollection z več poligoni', () => {
    const p = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    }
    const g = preberiObmocje(
      'x.json',
      JSON.stringify({ type: 'FeatureCollection', features: [{ geometry: p }, { geometry: p }] }),
    )
    expect(g.coordinates).toHaveLength(2)
  })
  it('KML Polygon', () => {
    const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Polygon><outerBoundaryIs><LinearRing>
      <coordinates>14.3,45.8,0 14.4,45.8,0 14.4,45.9,0 14.3,45.8,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>`
    const g = preberiObmocje('meja.kml', kml)
    expect(g.coordinates[0]![0]![1]).toEqual([14.4, 45.8])
  })
  it('GPX sled', () => {
    const gpx = `<gpx><trk><trkseg><trkpt lat="45.8" lon="14.3"/><trkpt lat="45.8" lon="14.4"/><trkpt lat="45.9" lon="14.4"/></trkseg></trk></gpx>`
    expect(preberiObmocje('sled.gpx', gpx).coordinates[0]![0]).toHaveLength(4)
  })
  it('datoteka brez območja javi razumljivo napako', () => {
    expect(() => preberiObmocje('x.geojson', JSON.stringify({ type: 'Point', coordinates: [0, 0] }))).toThrow(
      NapakaUvoza,
    )
    expect(() => preberiObmocje('x.kml', '<kml><Placemark/></kml>')).toThrow(/ni območja/)
    expect(() => preberiObmocje('x.kml', 'ni xml <')).toThrow(NapakaUvoza)
  })
})
