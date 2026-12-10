import L from 'leaflet'
import { afterEach, describe, expect, it } from 'vitest'
import { besediloOblacka, ikonaPina, ikonaZnacke, varnaBarva, varno } from './oznake'

// Imena risb, gostov in stojišč vpišejo uporabniki (tudi anonimni gostje): nikoli ne smejo postati HTML.
const ZLO = `<img src=x onerror="window.__xss=1">'"&`

afterEach(() => {
  document.body.innerHTML = ''
  delete (window as unknown as { __xss?: number }).__xss
})

describe('ubežanje besedila na karti', () => {
  it('varno ubeži vse posebne znake', () => {
    expect(varno(ZLO)).toBe('&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;&#39;&quot;&amp;')
  })

  it('oznaka stojišča in pin ne vsebujeta HTML iz imena', () => {
    const html = [
      ikonaZnacke(ZLO, { ime: ZLO }).options.html,
      ikonaPina('risba', ZLO, '#123456').options.html,
    ].join('')
    expect(html).not.toContain('<img')
  })

  it('neveljavna barva ne pride v atribut', () => {
    expect(varnaBarva('#12ab9F')).toBe('#12ab9F')
    expect(varnaBarva('red" onload="x')).toBe('#d6302b')
    expect(ikonaPina('risba', '', 'x"><img src=x>').options.html).not.toContain('<img')
  })

  it('oblaček na karti izriše ime kot besedilo, ne kot HTML', () => {
    const div = document.createElement('div')
    document.body.appendChild(div)
    const map = L.map(div).setView([46, 14], 13)
    // marker namesto črte: jsdom nima SVG za izris črt, oblaček pa je pri obeh isti (L.Tooltip)
    L.marker([46, 14], { icon: L.divIcon({ html: '' }) })
      .bindTooltip(besediloOblacka(ZLO))
      .addTo(map)
      .openTooltip()
    const oblacek = div.querySelector('.leaflet-tooltip')
    expect(oblacek?.textContent).toBe(ZLO)
    expect(div.querySelector('img')).toBeNull()
    map.remove()
  })

  it('kontrola: niz v oblačku Leaflet bi postal HTML (zato besediloOblacka)', () => {
    const div = document.createElement('div')
    document.body.appendChild(div)
    const map = L.map(div).setView([46, 14], 13)
    L.marker([46, 14], { icon: L.divIcon({ html: '' }) })
      .bindTooltip('<b>krepko</b>')
      .addTo(map)
      .openTooltip()
    expect(div.querySelector('.leaflet-tooltip b')).not.toBeNull()
    map.remove()
  })
})
