// 3D pogled lovišča: DMR kot mreža, nanj napet relief ali ortofoto, plus pogon.
import * as THREE from 'three';
import { OrbitControls } from './lib/three/OrbitControls.js';

const R = 6378137;
const merc = (lat, lon) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];

// višine so shranjene kot Int16 (decimetri) v base64 besedilu
async function naloziVisine(pot) {
  const b = atob((await (await fetch(pot)).text()).trim());
  const u8 = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
  return new Int16Array(u8.buffer);
}

export async function zazeni(el, { P, onIzberi, barve }) {
  const meta = await (await fetch('podatki/teren.json')).json();
  const vis = await naloziVisine('podatki/teren.b64.txt');
  const [imgW, imgH] = meta.slika_px;
  const M_PX = 0.5;                       // metrov na piksel slike
  const sirinaM = imgW * M_PX, globinaM = imgH * M_PX;
  const hMin = meta.min;

  // lat/lon -> lokalne koordinate (x vzhod, z jug, y višina nad hMin)
  const [[lat0, lon0], [lat1, lon1]] = P.meje;
  const [bx0, by0] = merc(lat0, lon0), [bx1, by1] = merc(lat1, lon1);
  function lokalno(lon, lat, z, dvig = 0) {
    const [x, y] = merc(lat, lon);
    const px = (x - bx0) / (bx1 - bx0) * imgW, py = (by1 - y) / (by1 - by0) * imgH;
    return new THREE.Vector3(px * M_PX - sirinaM / 2, z - hMin + dvig, py * M_PX - globinaM / 2);
  }

  // --- scena ---
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfdbe4');
  scene.fog = new THREE.Fog('#cfdbe4', 4500, 10000);
  const camera = new THREE.PerspectiveCamera(50, 1, 2, 14000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 40;
  controls.maxDistance = 7000;
  controls.screenSpacePanning = false;

  const svet = new THREE.Group();   // vse, kar se razteguje po višini
  scene.add(svet);

  // --- teren ---
  const geo = new THREE.PlaneGeometry(sirinaM, globinaM, meta.sirina - 1, meta.visina - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, vis[i] / 10 - hMin);
  geo.computeVertexNormals();
  // teksture: podlaga (relief/vegetacija/ortofoto), po želji s plastnicami (sestavljeno na canvasu)
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const slike = {}, teksture = {};
  const naloziSliko = pot => slike[pot] || (slike[pot] = new Promise((ok, napaka) => {
    const im = new Image(); im.onload = () => ok(im); im.onerror = napaka; im.src = pot;
  }));
  // sirse = true: pregledne slike celotnega območja 5×5 km (karta/pregled_*)
  async function tekstura(ime, plastnice, sirse = false) {
    const kljuc = ime + (plastnice ? '+p' : '') + (sirse ? '+s' : '');
    if (!teksture[kljuc]) {
      const podlaga = await naloziSliko(sirse ? `karta/pregled_${ime}.jpg` : `slike/${ime}.jpg`);
      let vir = podlaga;
      if (plastnice) {
        const c = document.createElement('canvas');
        c.width = podlaga.naturalWidth; c.height = podlaga.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(podlaga, 0, 0);
        ctx.drawImage(await naloziSliko(sirse ? 'karta/pregled_plastnice.png' : 'slike/plastnice.png'), 0, 0,
                      c.width, c.height);
        vir = c;
      }
      const t = new THREE.Texture(vir);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true;
      teksture[kljuc] = t;
    }
    return teksture[kljuc];
  }
  const mat = new THREE.MeshBasicMaterial({ map: await tekstura('relief', false) });
  svet.add(new THREE.Mesh(geo, mat));

  // --- širše območje 5×5 km: grobša mreža (~8 m), pod podrobnim terenom pogona ---
  const ms = await (await fetch('podatki/teren_sirse.json')).json();
  const visS = await naloziVisine('podatki/teren_sirse.b64.txt');
  const [[slat0, slon0], [slat1, slon1]] = ms.meje;
  const [sx0, sy0] = merc(slat0, slon0), [sx1, sy1] = merc(slat1, slon1);
  const n = ms.sirina * ms.visina;
  const posS = new Float32Array(n * 3), uvS = new Float32Array(n * 2);
  const notri = new Uint8Array(n);   // točka je znotraj podrobnega terena (z robom 12 m)
  for (let r = 0, i = 0; r < ms.visina; r++) for (let c = 0; c < ms.sirina; c++, i++) {
    const x = sx0 + c / (ms.sirina - 1) * (sx1 - sx0), y = sy1 - r / (ms.visina - 1) * (sy1 - sy0);
    const X = (x - bx0) / (bx1 - bx0) * imgW * M_PX - sirinaM / 2;
    const Z = (by1 - y) / (by1 - by0) * imgH * M_PX - globinaM / 2;
    posS.set([X, visS[i] / 10 - hMin - 0.5, Z], i * 3);
    uvS.set([c / (ms.sirina - 1), 1 - r / (ms.visina - 1)], i * 2);
    notri[i] = Math.abs(X) < sirinaM / 2 - 12 && Math.abs(Z) < globinaM / 2 - 12 ? 1 : 0;
  }
  const idx = [];
  for (let r = 0; r < ms.visina - 1; r++) for (let c = 0; c < ms.sirina - 1; c++) {
    const a = r * ms.sirina + c, b = a + 1, d = a + ms.sirina, e = d + 1;
    if (notri[a] && notri[b] && notri[d] && notri[e]) continue;   // tu je podroben teren
    idx.push(a, d, b, b, d, e);
  }
  const geoS = new THREE.BufferGeometry();
  geoS.setAttribute('position', new THREE.BufferAttribute(posS, 3));
  geoS.setAttribute('uv', new THREE.BufferAttribute(uvS, 2));
  geoS.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  const matS = new THREE.MeshBasicMaterial({ map: await tekstura('relief', false, true),
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  svet.add(new THREE.Mesh(geoS, matS));

  // --- pogon ---
  const F = P.features;
  const zbir = F.find(f => f.properties.vrsta === 'zbiralisce');
  const stojisca = F.filter(f => f.properties.vrsta === 'stojisce').sort((a, b) => a.properties.st - b.properties.st);
  const poti = {}; F.filter(f => f.properties.vrsta === 'pot').forEach(f => { poti[f.properties.st] = f; });
  const gonjaci = F.find(f => f.properties.vrsta === 'gonjaci');
  const tocka = (c, dvig) => lokalno(c[0], c[1], c[2], dvig);

  function cev(koord, barva, debelina, dvig = 1.5) {
    const pts = koord.map(c => tocka(c, dvig));
    const krivulja = new THREE.CatmullRomCurve3(pts);
    return new THREE.Mesh(new THREE.TubeGeometry(krivulja, Math.max(8, pts.length * 3), debelina, 6, false),
      new THREE.MeshBasicMaterial({ color: barva }));
  }

  // Oznake: »buciko« (krog z repkom, konica na vrhu droga) ali »tabletka« z napisom.
  // Spodnji rob sprajta je sidro, zato konica bucike stoji točno na drogu.
  const PISAVA = '700 40px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  function bucika(besedilo, { ozadje = '#1d2320', velikost = 0.05, zastava = false } = {}) {
    const c = document.createElement('canvas'); c.width = 96; c.height = 128;
    const x = c.getContext('2d');
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
    x.beginPath(); x.arc(48, 46, 34, Math.PI * 0.8, Math.PI * 2.2); x.lineTo(48, 120); x.closePath();
    x.fillStyle = ozadje; x.fill();
    x.shadowColor = 'transparent'; x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#fff';
    if (zastava) {
      x.strokeStyle = '#fff'; x.lineWidth = 4; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(38, 66); x.lineTo(38, 26); x.stroke();
      x.beginPath(); x.moveTo(38, 27); x.lineTo(62, 27); x.lineTo(55, 36); x.lineTo(62, 45); x.lineTo(38, 45); x.closePath(); x.fill();
    } else {
      x.font = PISAVA; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(besedilo, 48, 48);
    }
    return sprajt(c, velikost);
  }
  function tabletka(besedilo, { ozadje = 'rgba(29,35,32,.88)', velikost = 0.03 } = {}) {
    const c = document.createElement('canvas'); const x = c.getContext('2d');
    x.font = PISAVA; const w = Math.ceil(x.measureText(besedilo).width) + 44;
    c.width = w; c.height = 64;
    x.fillStyle = ozadje; x.beginPath(); x.roundRect(2, 2, w - 4, 60, 30); x.fill();
    x.font = PISAVA; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(besedilo, w / 2, 34);
    return sprajt(c, velikost);
  }
  function sprajt(c, velikost) {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false }));
    s.center.set(0.5, 0);
    s.scale.set(velikost * c.width / c.height, velikost, 1);
    s.renderOrder = 10;
    return s;
  }

  // drog: tanka temna črta od tal do bucike + svetla pikica na tleh
  const VISINA_DROGA = 10;
  const matDrog = new THREE.LineBasicMaterial({ color: '#1d2320', transparent: true, opacity: 0.6 });
  const geoPika = new THREE.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2);
  const matPika = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
  // Oznake (bucike, drogovi, napisi) NISO v raztegnjeni skupini »svet«: postavimo jih na
  // višino terena × poudarek, dolžina droga in velikost bucike pa ostaneta enaki.
  const oznake = new THREE.Group(); scene.add(oznake);
  const tockaN = (c, dvig = 0) => { const v = tocka(c, 0); v.y = v.y * svet.scale.y + dvig; return v; };
  function drog(c) {
    const g = new THREE.Group();
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([tockaN(c, 0), tockaN(c, VISINA_DROGA)]), matDrog));
    const p = new THREE.Mesh(geoPika, matPika); p.position.copy(tockaN(c, 0.4)); g.add(p);
    return g;
  }

  // gonjači (cev leži na terenu, zato je v »svet«)
  svet.add(cev(gonjaci.geometry.coordinates, '#ffffff', 1.9, 1.6), cev(gonjaci.geometry.coordinates, barve.gonjaci, 1.4, 2.6));

  // zbirališče, napis gonjačev, stojišča – ob vsaki spremembi poudarka višin se postavijo znova
  const sprajti = {};
  let stanje = { izbrano: null, levo: null, desno: null };
  function narisiOznake() {
    oznake.clear();
    const zbirS = bucika('', { ozadje: barve.zbir, zastava: true });
    zbirS.position.copy(tockaN(zbir.geometry.coordinates, VISINA_DROGA));
    oznake.add(drog(zbir.geometry.coordinates), zbirS);
    const { izbrano, levo, desno } = stanje;
    stojisca.forEach(s => {
      const st = s.properties.st;
      const slog = st === izbrano ? { ozadje: barve.jaz, velikost: 0.064 }
        : st === levo ? { ozadje: barve.levo } : st === desno ? { ozadje: barve.desno } : {};
      const sp = bucika(String(st), slog);
      sp.position.copy(tockaN(s.geometry.coordinates, VISINA_DROGA));
      sp.userData.st = st;
      sprajti[st] = sp;
      oznake.add(drog(s.geometry.coordinates), sp);
    });
    // črti do sosedov (med vrhovoma drogov)
    [[levo, barve.levo], [desno, barve.desno]].forEach(([n, barva]) => {
      if (n == null) return;
      const jaz = stojisca.find(s => s.properties.st === izbrano), sos = stojisca.find(s => s.properties.st === n);
      const a = tockaN(jaz.geometry.coordinates, VISINA_DROGA - 3), b = tockaN(sos.geometry.coordinates, VISINA_DROGA - 3);
      oznake.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 4, 0.35, 6),
        new THREE.MeshBasicMaterial({ color: barva, transparent: true, opacity: 0.85 })));
    });
  }
  function narisiStojisca(izbrano, levo, desno) { stanje = { izbrano, levo, desno }; narisiOznake(); }
  narisiStojisca(null);

  const izbor = new THREE.Group(); svet.add(izbor);

  // --- kamera ---
  // središče pogleda: sredina okvirja stojišč, zbirališča in poti gonjačev
  const okvirPogona = new THREE.Box3();
  [...stojisca.map(s => s.geometry.coordinates), zbir.geometry.coordinates, ...gonjaci.geometry.coordinates]
    .forEach(c => okvirPogona.expandByPoint(tocka(c, 0)));
  const sredisce = okvirPogona.getCenter(new THREE.Vector3());
  controls.target.copy(sredisce);
  camera.position.copy(sredisce).add(new THREE.Vector3(760, 480, 380));

  let animacija = null;
  function letiNa(cilj, kamera) {
    const t0 = performance.now(), zc = controls.target.clone(), zk = camera.position.clone();
    animacija = t => {
      const k = Math.min(1, (t - t0) / 900), e = k * k * (3 - 2 * k);
      controls.target.lerpVectors(zc, cilj, e);
      camera.position.lerpVectors(zk, kamera, e);
      if (k === 1) animacija = null;
    };
  }

  // --- izbor ---
  function izberi(st) {
    izbor.clear();
    const i = stojisca.findIndex(s => s.properties.st === st);
    const jaz = stojisca[i], levo = stojisca[i - 1], desno = stojisca[i + 1];
    narisiStojisca(st, levo?.properties.st, desno?.properties.st);
    izbor.add(cev(poti[st].geometry.coordinates, barve.pot, 1.0, 1.5));   // črti do sosedov riše narisiOznake
    // pogled izza stojišča (z vzhoda) proti pogonu
    // okvir: zbirališče, stojišče in oba soseda; gledamo z vzhoda, zato je širina zaslona ≈ smer S–J
    const okvir = new THREE.Box3();
    [zbir, jaz, levo, desno].forEach(s => { if (s) okvir.expandByPoint(tocka(s.geometry.coordinates, 0)); });
    const cilj = okvir.getCenter(new THREE.Vector3());
    cilj.y *= svet.scale.y;
    const vel = okvir.getSize(new THREE.Vector3());
    const razdalja = razdaljaZa(Math.max(220, Math.max(vel.z, vel.x * 0.6) * 1.35));
    const smer = new THREE.Vector3(0.82, 0.62, 0.1).normalize();   // z vzhoda, ~37° od zgoraj
    letiNa(cilj, nadTerenom(cilj.clone().addScaledVector(smer, razdalja)));
  }

  // razdalja kamere, da je razpon (m) viden tudi v širino na pokončnem zaslonu
  function razdaljaZa(razpon) {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const vidnaVisina = 1 - Math.min(odmikSpodaj, el.clientHeight * 0.6) / Math.max(el.clientHeight, 1);
    return Math.max(razpon / 2 / (t * camera.aspect), razpon / 2 / (t * vidnaVisina));
  }

  // kamera vsaj 80 m nad najvišjim terenom v okolici (da je ne zakrije pobočje)
  function nadTerenom(v) {
    const korak = meta.korak_m;
    const ci = Math.round((v.x + sirinaM / 2) / korak), ri = Math.round((v.z + globinaM / 2) / korak);
    let max = 0;
    for (let r = ri - 25; r <= ri + 25; r += 5) for (let c = ci - 25; c <= ci + 25; c += 5) {
      if (r < 0 || c < 0 || r >= meta.visina || c >= meta.sirina) continue;
      max = Math.max(max, vis[r * meta.sirina + c] / 10 - hMin);
    }
    v.y = Math.max(v.y, max * svet.scale.y + 80);
    return v;
  }

  // klik na stojišče
  const ray = new THREE.Raycaster(), miska = new THREE.Vector2();
  let dol = null;
  renderer.domElement.addEventListener('pointerdown', e => { dol = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!dol || Math.hypot(e.clientX - dol[0], e.clientY - dol[1]) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    miska.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(miska, camera);
    const zadetek = ray.intersectObjects(Object.values(sprajti))[0];
    if (zadetek) onIzberi(zadetek.object.userData.st);
  });

  // --- izris ---
  let aktiven = false, odmikSpodaj = 0, zacetekPostavljen = false;
  function velikost() {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    // središče pogleda dvigni nad spodnjo ploščo
    const ph = Math.min(odmikSpodaj, h * 0.6);
    if (ph > 0) camera.setViewOffset(w, h + ph, 0, ph, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function risi() { if (aktiven) renderer.render(scene, camera); }
  renderer.setAnimationLoop(t => {
    if (!aktiven) return;
    if (animacija) animacija(t);
    controls.update();
    renderer.render(scene, camera);
  });
  window.addEventListener('resize', velikost);


  return {
    aktiviraj(da) {
      aktiven = da;
      if (!da) return;
      velikost();
      if (!zacetekPostavljen) {   // pregled celotnega pogona
        zacetekPostavljen = true;
        const smer = new THREE.Vector3(0.75, 0.55, 0.37).normalize();
        controls.target.copy(sredisce).setY(sredisce.y * svet.scale.y);
        camera.position.copy(nadTerenom(controls.target.clone().addScaledVector(smer, razdaljaZa(650))));
      }
      risi();
    },
    odmik(px) { odmikSpodaj = px; velikost(); },
    izberi,
    async podlaga(ime, plastnice) {
      const [t, tS] = await Promise.all([tekstura(ime, plastnice), tekstura(ime, plastnice, true)]);
      mat.map = t; matS.map = tS; mat.needsUpdate = matS.needsUpdate = true; risi();
    },
    pretiravanje(f) {
      const razmerje = f / svet.scale.y;
      svet.scale.y = f;
      controls.target.y *= razmerje; nadTerenom(camera.position);
      narisiOznake();   // bucike na novo višino terena, a z enako dolžino droga
    },
  };
}
