// Vtičnik Vite: karte iz demo/karta (relief, ortofoto, plastnice, gozd) brez podvajanja v repozitoriju.
//  * razvoj: streže datoteke na /karta/*
//  * gradnja: jih kopira v dist/karta
//  * virtual:karta: metapodatki listov (KARTA, ORTO16) kot ES modul
import { cpSync, createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import type { Plugin } from 'vite'

const VIRTUALNI = 'virtual:karta'
const RAZRESEN = '\0' + VIRTUALNI
const VRSTE: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
}

function preberiGlobalno(pot: string, ime: string): unknown {
  const besedilo = readFileSync(pot, 'utf8').trim()
  const zacetek = `window.${ime} =`
  if (!besedilo.startsWith(zacetek)) throw new Error(`${pot}: pričakoval sem "${zacetek}"`)
  return JSON.parse(besedilo.slice(zacetek.length).replace(/;\s*$/, ''))
}

// Višinski model za 3D: demo/podatki/teren_sirse.{json,b64.txt} (DMR ~8 m za celotno karto).
const DATOTEKE_TERENA = ['teren_sirse.json', 'teren_sirse.b64.txt']

export function kartaIzDema(mapaDema: string, mapaPodatkov?: string): Plugin {
  const mapa = resolve(mapaDema)
  const podatki = mapaPodatkov ? resolve(mapaPodatkov) : null
  let izhod = 'dist'
  return {
    name: 'karta-iz-dema',
    configResolved(c) {
      izhod = resolve(c.root, c.build.outDir)
    },
    resolveId(id) {
      return id === VIRTUALNI ? RAZRESEN : undefined
    },
    load(id) {
      if (id !== RAZRESEN) return undefined
      const karta = preberiGlobalno(join(mapa, 'karta.js'), 'KARTA')
      const orto16 = existsSync(join(mapa, 'orto16.js'))
        ? preberiGlobalno(join(mapa, 'orto16.js'), 'ORTO16')
        : []
      return `export const KARTA = ${JSON.stringify(karta)};\nexport const ORTO16 = ${JSON.stringify(orto16)};\n`
    },
    configureServer(server) {
      server.middlewares.use('/karta', (req, res, naprej) => {
        const del = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/')
        const pot = normalize(join(mapa, del))
        if (!pot.startsWith(mapa) || !existsSync(pot) || !statSync(pot).isFile()) return naprej()
        res.setHeader('Content-Type', VRSTE[extname(pot)] ?? 'application/octet-stream')
        res.setHeader('Cache-Control', 'public, max-age=3600')
        createReadStream(pot).pipe(res)
      })
      server.middlewares.use('/teren', (req, res, naprej) => {
        const ime = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/').replace(/^\//, '')
        if (!podatki || !DATOTEKE_TERENA.includes(ime)) return naprej()
        res.setHeader('Content-Type', ime.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8')
        res.setHeader('Cache-Control', 'public, max-age=3600')
        createReadStream(join(podatki, ime)).pipe(res)
      })
    },
    closeBundle() {
      cpSync(mapa, join(izhod, 'karta'), { recursive: true })
      if (podatki) for (const ime of DATOTEKE_TERENA) cpSync(join(podatki, ime), join(izhod, 'teren', ime))
    },
  }
}
