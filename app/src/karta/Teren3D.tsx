// 3D pogled: DMR (višinski model iz LiDAR) z napeto podlago, na njem pogon, stojišča in poti.
// Naloži se šele ob preklopu na 3D (three.js je v ločenem paketu).
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { KARTA } from 'virtual:karta'
import type { VrstaPodlage } from './podlaga'
import type { Sloji3D, Tocka3D } from './sloji3d'

type Meta = {
  sirina: number
  visina: number
  meje: [[number, number], [number, number]]
  min: number
  max: number
}

type Teren = {
  meta: Meta
  visine: Int16Array
  korak: number
  /** lat/lng → lokalne koordinate v metrih (x vzhod, z jug), y višina nad min (brez poudarka) */
  lokalno: (lat: number, lng: number) => { x: number; z: number }
  visinaV: (lat: number, lng: number) => number
}

let nalaganje: Promise<Teren> | null = null

function naloziTeren(): Promise<Teren> {
  nalaganje ??= (async () => {
    const meta = (await (await fetch('/teren/teren_sirse.json')).json()) as Meta
    const b = atob((await (await fetch('/teren/teren_sirse.b64.txt')).text()).trim())
    const u8 = new Uint8Array(b.length)
    for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i)
    const visine = new Int16Array(u8.buffer)
    const [[lat0, lng0], [lat1, lng1]] = meta.meje
    const latS = (lat0 + lat1) / 2
    const mx = Math.cos((latS * Math.PI) / 180) * 111320
    const mz = 110540
    const sirinaM = (lng1 - lng0) * mx
    const globinaM = (lat1 - lat0) * mz
    const lokalno = (lat: number, lng: number) => ({
      x: (lng - lng0) * mx - sirinaM / 2,
      z: (lat1 - lat) * mz - globinaM / 2,
    })
    // višina v točki: bilinearno med vozlišči mreže (vrstica 0 je na severu)
    const visinaV = (lat: number, lng: number) => {
      const c = ((lng - lng0) / (lng1 - lng0)) * (meta.sirina - 1)
      const r = ((lat1 - lat) / (lat1 - lat0)) * (meta.visina - 1)
      const c0 = Math.max(0, Math.min(meta.sirina - 2, Math.floor(c)))
      const r0 = Math.max(0, Math.min(meta.visina - 2, Math.floor(r)))
      const fc = Math.min(1, Math.max(0, c - c0))
      const fr = Math.min(1, Math.max(0, r - r0))
      const v = (rr: number, cc: number) => visine[rr * meta.sirina + cc]! / 10
      const z =
        v(r0, c0) * (1 - fc) * (1 - fr) +
        v(r0, c0 + 1) * fc * (1 - fr) +
        v(r0 + 1, c0) * (1 - fc) * fr +
        v(r0 + 1, c0 + 1) * fc * fr
      return z - meta.min
    }
    return { meta, visine, korak: 1, lokalno, visinaV }
  })()
  return nalaganje
}

function tockeFokusa(sloji: Sloji3D): [number, number][] {
  return sloji.fokus?.length
    ? sloji.fokus
    : [...sloji.tocke.map((t) => t.polozaj), ...sloji.crte.flatMap((c) => c.tocke)]
}

const naloziSliko = (url: string) =>
  new Promise<HTMLImageElement>((ok, napaka) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = napaka
    im.src = url
  })

const PISAVA = '800 40px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** Pin na drogu (sprajt): krog s številko ali zastavico, bel rob, senca. */
function pin(t: Tocka3D, anizotropija: number): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 112
  c.height = 144
  const x = c.getContext('2d')!
  const barva = t.barva ?? '#1d2320'
  x.shadowColor = 'rgba(0,0,0,.4)'
  x.shadowBlur = 10
  x.shadowOffsetY = 4
  x.beginPath()
  x.arc(56, 52, 38, Math.PI * 0.78, Math.PI * 2.22)
  x.lineTo(56, 136)
  x.closePath()
  const g = x.createLinearGradient(0, 14, 0, 100)
  g.addColorStop(0, barva)
  g.addColorStop(1, '#0d110f')
  x.fillStyle = barva === '#1d2320' ? g : barva
  x.fill()
  x.shadowColor = 'transparent'
  x.lineWidth = 6
  x.strokeStyle = '#fff'
  x.stroke()
  x.fillStyle = '#fff'
  if (t.zastava) {
    x.lineWidth = 5
    x.lineJoin = 'round'
    x.beginPath()
    x.moveTo(44, 76)
    x.lineTo(44, 28)
    x.stroke()
    x.beginPath()
    x.moveTo(44, 29)
    x.lineTo(72, 29)
    x.lineTo(64, 40)
    x.lineTo(72, 51)
    x.lineTo(44, 51)
    x.closePath()
    x.fill()
  } else {
    x.font = t.besedilo.length > 2 ? PISAVA.replace('40px', '30px') : PISAVA
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(t.besedilo, 56, 54)
  }
  const tekstura = new THREE.CanvasTexture(c)
  tekstura.colorSpace = THREE.SRGBColorSpace
  tekstura.anisotropy = anizotropija
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tekstura, depthTest: false, sizeAttenuation: false }),
  )
  s.center.set(0.5, 0)
  const v = t.poudarjeno ? 0.075 : 0.055
  s.scale.set((v * c.width) / c.height, v, 1)
  s.renderOrder = t.poudarjeno ? 20 : 10
  s.userData.id = t.id
  return s
}

export default function Teren3D({
  sloji,
  podlaga,
  odmikSpodaj = 0,
  ob,
}: {
  sloji: Sloji3D
  podlaga: VrstaPodlage
  odmikSpodaj?: number
  ob?: (id: string) => void
}) {
  const vsebnik = useRef<HTMLDivElement>(null)
  const [napaka, nastaviNapako] = useState<string | null>(null)
  const [poudarek, nastaviPoudarek] = useState(1.5)
  const scenaRef = useRef<{
    teren: Teren
    renderer: THREE.WebGLRenderer
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    controls: OrbitControls
    svet: THREE.Group
    oznake: THREE.Group
    material: THREE.MeshBasicMaterial
    anizotropija: number
    podrobno: THREE.Mesh | null
  } | null>(null)
  const obRef = useRef(ob)
  obRef.current = ob
  const [pripravljeno, nastaviPripravljeno] = useState(false)

  // scena (enkrat)
  useEffect(() => {
    let ziv = true
    let ciscenje = () => undefined as void
    naloziTeren()
      .then((teren) => {
        if (!ziv || !vsebnik.current) return
        const el = vsebnik.current
        const renderer = new THREE.WebGLRenderer({ antialias: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        renderer.outputColorSpace = THREE.SRGBColorSpace
        el.appendChild(renderer.domElement)
        const scene = new THREE.Scene()
        // nebo: mehak preliv in megla, da se rob terena zlije
        const nebo = document.createElement('canvas')
        nebo.width = 2
        nebo.height = 256
        const nx = nebo.getContext('2d')!
        const ng = nx.createLinearGradient(0, 0, 0, 256)
        ng.addColorStop(0, '#9fc3e0')
        ng.addColorStop(1, '#e7eef2')
        nx.fillStyle = ng
        nx.fillRect(0, 0, 2, 256)
        const nebesa = new THREE.CanvasTexture(nebo)
        nebesa.colorSpace = THREE.SRGBColorSpace
        scene.background = nebesa
        scene.fog = new THREE.Fog('#dfe8ee', 3500, 9000)
        const camera = new THREE.PerspectiveCamera(48, 1, 10, 16000)
        const controls = new OrbitControls(camera, renderer.domElement)
        controls.enableDamping = true
        controls.dampingFactor = 0.08
        controls.maxPolarAngle = Math.PI * 0.47
        controls.minDistance = 80
        controls.maxDistance = 8000
        controls.screenSpacePanning = false

        // teren: mreža vozlišč DMR (na telefonu vsako drugo vozlišče)
        const { meta, visine } = teren
        const korak = el.clientWidth < 700 ? 2 : 1
        const w = Math.floor((meta.sirina - 1) / korak) + 1
        const h = Math.floor((meta.visina - 1) / korak) + 1
        const pos = new Float32Array(w * h * 3)
        const uv = new Float32Array(w * h * 2)
        const [[lat0, lng0], [lat1, lng1]] = meta.meje
        for (let r = 0; r < h; r++)
          for (let c = 0; c < w; c++) {
            const i = r * w + c
            const rr = r * korak
            const cc = c * korak
            const lat = lat1 - (rr / (meta.visina - 1)) * (lat1 - lat0)
            const lng = lng0 + (cc / (meta.sirina - 1)) * (lng1 - lng0)
            const p = teren.lokalno(lat, lng)
            pos.set([p.x, visine[rr * meta.sirina + cc]! / 10 - meta.min, p.z], i * 3)
            uv.set([cc / (meta.sirina - 1), 1 - rr / (meta.visina - 1)], i * 2)
          }
        const indeksi = new Uint32Array((w - 1) * (h - 1) * 6)
        let k = 0
        for (let r = 0; r < h - 1; r++)
          for (let c = 0; c < w - 1; c++) {
            const a = r * w + c
            indeksi.set([a, a + w, a + 1, a + 1, a + w, a + w + 1], k)
            k += 6
          }
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
        geo.setIndex(new THREE.BufferAttribute(indeksi, 1))
        const material = new THREE.MeshBasicMaterial({ color: '#ffffff' })
        const svet = new THREE.Group()
        svet.add(new THREE.Mesh(geo, material))
        scene.add(svet)
        const oznake = new THREE.Group()
        scene.add(oznake)
        const anizotropija = renderer.capabilities.getMaxAnisotropy()
        scenaRef.current = {
          teren,
          renderer,
          scene,
          camera,
          controls,
          svet,
          oznake,
          material,
          anizotropija,
          podrobno: null,
        }

        const velikost = () => {
          const sw = el.clientWidth
          const sh = el.clientHeight
          if (!sw || !sh) return
          renderer.setSize(sw, sh, false)
          renderer.domElement.style.width = '100%'
          renderer.domElement.style.height = '100%'
          camera.aspect = sw / sh
          camera.updateProjectionMatrix()
          oznake.traverse((o) => {
            if (o instanceof Line2) (o.material as LineMaterial).resolution.set(sw, sh)
          })
        }
        const opazovalec = new ResizeObserver(velikost)
        opazovalec.observe(el)
        velikost()

        // klik na pin
        const zarek = new THREE.Raycaster()
        const miska = new THREE.Vector2()
        let dol: [number, number] | null = null
        const pritisk = (e: PointerEvent) => {
          dol = [e.clientX, e.clientY]
        }
        const spust = (e: PointerEvent) => {
          if (!dol || Math.hypot(e.clientX - dol[0], e.clientY - dol[1]) > 6) return
          const okvir = renderer.domElement.getBoundingClientRect()
          miska.set(
            ((e.clientX - okvir.left) / okvir.width) * 2 - 1,
            -((e.clientY - okvir.top) / okvir.height) * 2 + 1,
          )
          zarek.setFromCamera(miska, camera)
          const zadetek = zarek.intersectObjects(oznake.children.filter((o) => o instanceof THREE.Sprite))[0]
          if (zadetek?.object.userData.id) obRef.current?.(zadetek.object.userData.id as string)
        }
        renderer.domElement.addEventListener('pointerdown', pritisk)
        renderer.domElement.addEventListener('pointerup', spust)
        renderer.setAnimationLoop(() => {
          controls.update()
          renderer.render(scene, camera)
        })
        nastaviPripravljeno(true)
        ciscenje = () => {
          opazovalec.disconnect()
          renderer.setAnimationLoop(null)
          renderer.domElement.removeEventListener('pointerdown', pritisk)
          renderer.domElement.removeEventListener('pointerup', spust)
          controls.dispose()
          geo.dispose()
          material.map?.dispose()
          material.dispose()
          renderer.dispose()
          renderer.domElement.remove()
          scenaRef.current = null
        }
      })
      .catch(
        () =>
          ziv &&
          nastaviNapako('Višinskega modela ni mogoče naložiti. Prenesi lov za brez signala, ko imaš signal.'),
      )
    return () => {
      ziv = false
      ciscenje()
    }
  }, [])

  // podlaga (tekstura)
  useEffect(() => {
    const s = scenaRef.current
    if (!pripravljeno || !s) return
    new THREE.TextureLoader().load(`/karta/pregled_${podlaga}.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = s.anizotropija
      s.material.map?.dispose()
      s.material.map = t
      s.material.needsUpdate = true
    })
  }, [podlaga, pripravljeno])

  // podrobna tekstura okoli pogona: listi karte 1×1 km (~0,5 m/piksel) na izseku terena
  const kljucObmocja = JSON.stringify(tockeFokusa(sloji)).length
  useEffect(() => {
    const s = scenaRef.current
    if (!pripravljeno || !s) return
    let ziv = true
    const tocke = tockeFokusa(sloji)
    if (!tocke.length) return
    const rob = 0.004 // ~300 m
    const lat0 = Math.min(...tocke.map((t) => t[0])) - rob
    const lat1 = Math.max(...tocke.map((t) => t[0])) + rob
    const lng0 = Math.min(...tocke.map((t) => t[1])) - rob * 1.4
    const lng1 = Math.max(...tocke.map((t) => t[1])) + rob * 1.4
    const listi = KARTA.kosi
      .filter(
        (k) =>
          k.ima[podlaga] &&
          k.meje[0][0] < lat1 &&
          k.meje[1][0] > lat0 &&
          k.meje[0][1] < lng1 &&
          k.meje[1][1] > lng0,
      )
      .slice(0, 9)
    if (!listi.length) return
    const L0 = Math.min(...listi.map((k) => k.meje[0][0]))
    const L1 = Math.max(...listi.map((k) => k.meje[1][0]))
    const G0 = Math.min(...listi.map((k) => k.meje[0][1]))
    const G1 = Math.max(...listi.map((k) => k.meje[1][1]))
    ;(async () => {
      const slike = await Promise.all(
        listi.map((k) => naloziSliko(`/karta/${podlaga}_${k.id}.jpg`).catch(() => null)),
      )
      if (!ziv || !scenaRef.current) return
      const pxNaStopinjo = Math.min(
        4096 / (G1 - G0),
        4096 / (L1 - L0),
        2013 / (listi[0]!.meje[1][1] - listi[0]!.meje[0][1]),
      )
      const platno = document.createElement('canvas')
      platno.width = Math.round((G1 - G0) * pxNaStopinjo)
      platno.height = Math.round((L1 - L0) * pxNaStopinjo)
      const ctx = platno.getContext('2d')!
      listi.forEach((k, i) => {
        const im = slike[i]
        if (!im) return
        ctx.drawImage(
          im,
          (k.meje[0][1] - G0) * pxNaStopinjo,
          (L1 - k.meje[1][0]) * pxNaStopinjo,
          (k.meje[1][1] - k.meje[0][1]) * pxNaStopinjo,
          (k.meje[1][0] - k.meje[0][0]) * pxNaStopinjo,
        )
      })
      const tekstura = new THREE.CanvasTexture(platno)
      tekstura.colorSpace = THREE.SRGBColorSpace
      tekstura.anisotropy = s.anizotropija
      // izsek mreže DMR za ta okvir
      const { meta, visine } = s.teren
      const [[mLat0, mLng0], [mLat1, mLng1]] = meta.meje
      const c0 = Math.max(0, Math.floor(((G0 - mLng0) / (mLng1 - mLng0)) * (meta.sirina - 1)))
      const c1 = Math.min(meta.sirina - 1, Math.ceil(((G1 - mLng0) / (mLng1 - mLng0)) * (meta.sirina - 1)))
      const r0 = Math.max(0, Math.floor(((mLat1 - L1) / (mLat1 - mLat0)) * (meta.visina - 1)))
      const r1 = Math.min(meta.visina - 1, Math.ceil(((mLat1 - L0) / (mLat1 - mLat0)) * (meta.visina - 1)))
      const w = c1 - c0 + 1
      const h = r1 - r0 + 1
      const pos = new Float32Array(w * h * 3)
      const uv = new Float32Array(w * h * 2)
      for (let r = 0; r < h; r++)
        for (let c = 0; c < w; c++) {
          const rr = r0 + r
          const cc = c0 + c
          const lat = mLat1 - (rr / (meta.visina - 1)) * (mLat1 - mLat0)
          const lng = mLng0 + (cc / (meta.sirina - 1)) * (mLng1 - mLng0)
          const p = s.teren.lokalno(lat, lng)
          pos.set([p.x, visine[rr * meta.sirina + cc]! / 10 - meta.min + 0.15, p.z], (r * w + c) * 3)
          uv.set([(lng - G0) / (G1 - G0), (lat - L0) / (L1 - L0)], (r * w + c) * 2)
        }
      const indeksi: number[] = []
      for (let r = 0; r < h - 1; r++)
        for (let c = 0; c < w - 1; c++) {
          const a = r * w + c
          indeksi.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
        }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
      geo.setIndex(indeksi)
      // zunaj listov je platno prozorno: tam ostane pregledna podlaga
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map: tekstura,
          transparent: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      )
      if (s.podrobno) {
        s.svet.remove(s.podrobno)
        s.podrobno.geometry.dispose()
        ;(s.podrobno.material as THREE.MeshBasicMaterial).map?.dispose()
      }
      s.podrobno = mesh
      s.svet.add(mesh)
    })()
    return () => {
      ziv = false
    }
    // ključ obmocja povzema točke fokusa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podlaga, pripravljeno, kljucObmocja])

  // poudarek višin, pini, poti, območja
  useEffect(() => {
    const s = scenaRef.current
    if (!pripravljeno || !s) return
    const { teren, oznake, svet, anizotropija } = s
    svet.scale.y = poudarek
    oznake.clear()
    const v3 = (lat: number, lng: number, dvig = 0) => {
      const p = teren.lokalno(lat, lng)
      return new THREE.Vector3(p.x, teren.visinaV(lat, lng) * poudarek + dvig, p.z)
    }
    // črta, položena na teren: zgosti na ~6 m, da sledi reliefu
    const polozena = (tocke: [number, number][], dvig: number) => {
      const out: THREE.Vector3[] = []
      for (let i = 0; i < tocke.length; i++) {
        const a = tocke[i]!
        out.push(v3(a[0], a[1], dvig))
        const b = tocke[i + 1]
        if (!b) break
        const n = Math.min(60, Math.ceil(v3(a[0], a[1]).distanceTo(v3(b[0], b[1])) / 6))
        for (let j = 1; j < n; j++)
          out.push(v3(a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n, dvig))
      }
      return out
    }
    // črte s stalno debelino v pikslih (vidne tudi od daleč), z belim robom
    const el = vsebnik.current
    const locljivost = new THREE.Vector2(el?.clientWidth ?? 1, el?.clientHeight ?? 1)
    const crta = (tocke: THREE.Vector3[], barva: string, px: number, zaprta = false) => {
      if (tocke.length < 2) return
      const vse = zaprta ? [...tocke, tocke[0]!] : tocke
      for (const [b, sirina, red, dvig] of [
        ['#ffffff', px + 3, 5, 0],
        [barva, px, 6, 0.6],
      ] as const) {
        const g = new LineGeometry()
        g.setPositions(vse.flatMap((v) => [v.x, v.y + dvig, v.z]))
        const m = new LineMaterial({
          color: new THREE.Color(b),
          linewidth: sirina,
          resolution: locljivost,
          depthTest: true,
          // rob ne zapiše globine, sicer prekrije barvno črto na isti višini
          depthWrite: b !== '#ffffff',
          transparent: true,
        })
        const l = new Line2(g, m)
        l.renderOrder = red
        oznake.add(l)
      }
    }
    for (const o of sloji.obmocja) crta(polozena(o.obroc, 4), o.barva, 2.5, true)
    for (const c of sloji.crte) crta(polozena(c.tocke, 4.5), c.barva, (c.debelina ?? 1.3) * 2.6)
    const drog = new THREE.LineBasicMaterial({ color: '#1d2320', transparent: true, opacity: 0.65 })
    const pika = new THREE.CircleGeometry(2.4, 20).rotateX(-Math.PI / 2)
    const matPika = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 })
    for (const t of sloji.tocke) {
      const [lat, lng] = t.polozaj
      const visina = t.poudarjeno ? 18 : 12
      oznake.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([v3(lat, lng, 0.3), v3(lat, lng, visina)]),
          drog,
        ),
      )
      const p = new THREE.Mesh(pika, matPika)
      p.position.copy(v3(lat, lng, 0.5))
      oznake.add(p)
      const sp = pin(t, anizotropija)
      sp.position.copy(v3(lat, lng, visina))
      oznake.add(sp)
    }
    return () => {
      oznake.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line || o instanceof Line2) o.geometry.dispose()
        if (o instanceof THREE.Sprite) o.material.map?.dispose()
      })
    }
  }, [sloji, poudarek, pripravljeno])

  // začetni pogled: okvir fokusa (ali vseh oznak), gledamo z jugovzhoda pod ~35°
  const kljucFokusa = JSON.stringify(sloji.fokus ?? sloji.tocke.map((t) => t.polozaj)).length
  useEffect(() => {
    const s = scenaRef.current
    if (!pripravljeno || !s) return
    const tocke = sloji.fokus?.length
      ? sloji.fokus
      : [...sloji.tocke.map((t) => t.polozaj), ...sloji.crte.flatMap((c) => c.tocke)]
    const okvir = new THREE.Box3()
    for (const [lat, lng] of tocke) {
      const p = s.teren.lokalno(lat, lng)
      okvir.expandByPoint(new THREE.Vector3(p.x, s.teren.visinaV(lat, lng) * poudarek, p.z))
    }
    if (okvir.isEmpty())
      okvir.setFromCenterAndSize(new THREE.Vector3(0, 0, 0), new THREE.Vector3(3000, 100, 3000))
    const sredisce = okvir.getCenter(new THREE.Vector3())
    const vel = okvir.getSize(new THREE.Vector3())
    const razdalja = Math.max(950, Math.max(vel.x, vel.z) * 2.4)
    s.controls.target.copy(sredisce)
    s.camera.position
      .copy(sredisce)
      .add(new THREE.Vector3(0.35, 0.48, 0.8).normalize().multiplyScalar(razdalja))
    // središče dvigni nad spodnjo ploščo
    const el = vsebnik.current
    if (el && odmikSpodaj > 0) {
      const sh = el.clientHeight
      const ph = Math.min(odmikSpodaj, sh * 0.6)
      s.camera.setViewOffset(el.clientWidth, sh + ph, 0, ph, el.clientWidth, sh)
      s.camera.updateProjectionMatrix()
    }
    s.controls.update()
    // ob spremembi poudarka ne skačemo s kamero
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kljucFokusa, pripravljeno, odmikSpodaj])

  return (
    <div className="absolute inset-0 z-[950] bg-[#dfe8ee]">
      <div ref={vsebnik} className="absolute inset-0 touch-none" />
      {!pripravljeno && !napaka && (
        <div className="absolute inset-0 grid place-items-center text-sm font-semibold text-sivo">
          Nalagam relief …
        </div>
      )}
      {napaka && (
        <div className="absolute inset-x-4 top-1/2 rounded-xl bg-white p-4 text-center text-sm shadow-senca">
          {napaka}
        </div>
      )}
      {pripravljeno && (
        <div
          className="absolute right-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+96px)] z-10 flex items-center gap-1 rounded-xl bg-white/95 p-1 shadow-senca backdrop-blur"
          role="radiogroup"
          aria-label="Poudarek višin"
        >
          <span className="px-1.5 text-[11px] font-bold uppercase tracking-wide text-sivo">Višine</span>
          {[1, 1.5, 2.5].map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={poudarek === p}
              onClick={() => nastaviPoudarek(p)}
              className={`h-8 min-w-[40px] rounded-lg px-2 text-[13px] font-bold ${poudarek === p ? 'bg-besedilo text-white' : 'text-sivo'}`}
            >
              {p.toLocaleString('sl-SI')}×
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
