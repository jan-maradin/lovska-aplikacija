// Demo za predstavitev: realna LD z dvema lovoma, ki pokažeta, kaj aplikacija zna.
//
//  * »Skupni lov na Gabrovici« (danes): vabila in odgovori, gostje (član pripelje gosta,
//    gonjači prek povezave brez računa), psi, potrjena pravila, prisotnost na zboru, kontrolni
//    seznam, dva pogona (Gabrovica z objavljeno razporeditvijo po žrebu, Pod Lazom še skrit),
//    zaklenjeno in začasno stojišče, nastavljači, pot vsakega gonjača, risbe lova, prvi odstrel.
//  * »Jesenski skupni lov« (21. 11. 2026): kopija prvega lova, izveden do konca, z zbirom
//    odstrela in potrjenim (zaklenjenim) poročilom.
//
// Vse gre prek pravega API (Auth, RLS, RPC), kot v aplikaciji. Zagon iz mape app/:
//   npx vite-node scripts/demo-lov.ts
// Rabi app/.env.local (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, TEST_GESLO), v Supabase
// Confirm email = OFF in Anonymous sign-ins = ON. Testni računi so @lov.test z geslom TEST_GESLO.
// Če demo lova že obstajata, skripta ne naredi ničesar (potrjenega lova RLS ne dovoli izbrisati).
import { readFileSync } from 'node:fs'
import { loadEnv } from 'vite'
import { clan, gost, vpisiVLd, type Odjemalec } from '../tests/odjemalci'

Object.assign(process.env, loadEnv('development', process.cwd(), ''))

const LD = 'LD Testna dolina'
const NAZIV_DANES = 'Skupni lov na Gabrovici'
const NAZIV_JESEN = 'Jesenski skupni lov'
const DATUM_JESEN = '2026-11-21'

// ---------------------------------------------------------------------------
// Karta: koordinate so v pikslih pregleda demo/karta/pregled_vegetacija.jpg, pomanjšanega na
// 1926 × 1932 px (sloj »Gozd«). Pogona sta v sklenjenem gozdu jugovzhodno od travnikov,
// linija stojišč je na robu gozda, gonjači gonijo proti njej.
// ---------------------------------------------------------------------------
type LL = [number, number] // [lat, lng]
const KARTA = JSON.parse(
  readFileSync('../demo/karta/karta.js', 'utf8')
    .trim()
    .replace(/^window\.KARTA\s*=\s*/, '')
    .replace(/;\s*$/, ''),
) as { meje: [LL, LL] }
const [[JUG, ZAHOD], [SEVER, VZHOD]] = KARTA.meje
const px = (x: number, y: number): LL => [
  SEVER - (y / 1932) * (SEVER - JUG),
  ZAHOD + (x / 1926) * (VZHOD - ZAHOD),
]

const tocka = ([la, lo]: LL) => `SRID=4326;POINT(${lo.toFixed(7)} ${la.toFixed(7)})`
const crta = (t: LL[]) =>
  `SRID=4326;LINESTRING(${t.map(([la, lo]) => `${lo.toFixed(7)} ${la.toFixed(7)}`).join(',')})`
const vecCrt = (t: LL[]) =>
  `SRID=4326;MULTILINESTRING((${t.map(([la, lo]) => `${lo.toFixed(7)} ${la.toFixed(7)}`).join(',')}))`
const poligon = (t: LL[]) =>
  `SRID=4326;POLYGON((${[...t, t[0]!].map(([la, lo]) => `${lo.toFixed(7)} ${la.toFixed(7)}`).join(',')}))`

/** Ponovljivo naključje (mulberry32), da je demo ob vsakem zagonu enak. */
function nakljucje(seme: number) {
  return () => {
    seme |= 0
    seme = (seme + 0x6d2b79f5) | 0
    let t = Math.imul(seme ^ (seme >>> 15), 1 | seme)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Pot gonjača od začetka do konca: rahlo vijuga, kot hoja skozi gozd (v metrih okoli 20 m). */
function potGonjaca(od: LL, do_: LL, seme: number): LL[] {
  const r = nakljucje(seme)
  const n = 16
  const mx = 111320 * Math.cos((od[0] * Math.PI) / 180)
  const my = 110540
  const dx = (do_[1] - od[1]) * mx
  const dy = (do_[0] - od[0]) * my
  const d = Math.hypot(dx, dy)
  const [nx, ny] = [-dy / d, dx / d]
  const faza = r() * Math.PI * 2
  const a = 14 + r() * 12
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const zamik =
      (i === 0 || i === n ? 0 : a * Math.sin(faza + t * Math.PI * 2.4) + (r() - 0.5) * 10) * (1 - t * 0.4)
    return [od[0] + (dy * t + ny * zamik) / my, od[1] + (dx * t + nx * zamik) / mx] as LL
  })
}

const POGONI = [
  {
    zap: 1,
    ime: 'Gabrovica',
    obmocje: [px(1352, 1035), px(1640, 1010), px(1700, 1180), px(1660, 1340), px(1352, 1352)],
    // linija na zahodnem robu gozda, od severa proti jugu
    stojisca: Array.from({ length: 9 }, (_, i) => px(1336 - 12 * Math.sin((Math.PI * i) / 8), 1050 + i * 36)),
    stevilke: ['11', '12', '13', '14', '15', '16', '17', '18', '19'],
    smer: [px(1650, 1190), px(1395, 1190)],
    zbirnaPot: [px(1655, 1015), px(1705, 1110), px(1700, 1200), px(1680, 1290), px(1650, 1345)],
    // gonjači začnejo ob vzhodnem robu in gonijo proti liniji (konec ~60 m pred stojišči)
    gonja: (i: number, n: number): [LL, LL] => {
      const y = 1035 + ((i + 0.5) * 300) / n
      return [px(1690 - Math.abs(y - 1180) * 0.15, y), px(1398, y)]
    },
  },
  {
    zap: 2,
    ime: 'Pod Lazom',
    obmocje: [px(1300, 1420), px(1560, 1400), px(1600, 1560), px(1540, 1710), px(1320, 1720), px(1270, 1570)],
    // linija ob gozdni cesti na severnem robu, od zahoda proti vzhodu; zadnje je začasno
    stojisca: Array.from({ length: 9 }, (_, i) => px(1295 + i * 35, 1394 - 8 * Math.sin((Math.PI * i) / 8))),
    stevilke: ['21', '22', '23', '24', '25', '26', '27', '28', null],
    smer: [px(1435, 1690), px(1435, 1445)],
    zbirnaPot: [px(1325, 1730), px(1430, 1745), px(1540, 1725)],
    gonja: (i: number, n: number): [LL, LL] => {
      const x = 1310 + ((i + 0.5) * 250) / n
      return [px(x, 1728), px(x, 1450)]
    },
  },
] as const

const ZBOR = px(1225, 1300)

// ---------------------------------------------------------------------------
// Ljudje: prvih sedem obstaja iz seed-razvoj.ts, ostali so novi člani LD.
// ---------------------------------------------------------------------------
type Clovek = { email: string; ime: string; priimek: string; tel: string; vloge?: ('clan' | 'pripravnik')[] }
const LJUDJE: Record<string, Clovek> = {
  vodja: { email: 'vodja@lov.test', ime: 'Janez', priimek: 'Vodja', tel: '040 000 001' },
  marko: { email: 'marko@lov.test', ime: 'Marko', priimek: 'Kovač', tel: '040 000 002' },
  ana: { email: 'ana@lov.test', ime: 'Ana', priimek: 'Zupan', tel: '040 000 003' },
  tone: { email: 'tone@lov.test', ime: 'Tone', priimek: 'Horvat', tel: '040 000 004' },
  miha: { email: 'miha@lov.test', ime: 'Miha', priimek: 'Krajnc', tel: '040 000 005' },
  peter: { email: 'peter@lov.test', ime: 'Peter', priimek: 'Novak', tel: '040 000 006' },
  luka: { email: 'luka@lov.test', ime: 'Luka', priimek: 'Potočnik', tel: '040 000 007' },
  franc: { email: 'franc@lov.test', ime: 'Franc', priimek: 'Kralj', tel: '041 210 118' },
  gregor: { email: 'gregor@lov.test', ime: 'Gregor', priimek: 'Bizjak', tel: '031 554 902' },
  jure: { email: 'jure@lov.test', ime: 'Jure', priimek: 'Kos', tel: '040 778 315' },
  matej: { email: 'matej@lov.test', ime: 'Matej', priimek: 'Zorman', tel: '051 332 047' },
  bostjan: { email: 'bostjan@lov.test', ime: 'Boštjan', priimek: 'Rozman', tel: '041 908 663' },
  nina: { email: 'nina@lov.test', ime: 'Nina', priimek: 'Turk', tel: '040 615 220' },
  rok: { email: 'rok@lov.test', ime: 'Rok', priimek: 'Hribar', tel: '031 117 584', vloge: ['pripravnik'] },
}
type Ime = keyof typeof LJUDJE

const PSI = [
  { lastnik: 'miha', ime: 'Bor', pasma: 'bavarski barvar', krvosledec: true },
  { lastnik: 'nina', ime: 'Luna', pasma: 'nemški lovski terier', krvosledec: false },
  { lastnik: 'tone', ime: 'Aron', pasma: 'slovenski brak', krvosledec: false },
] as const

const PRAVILA = `Streljamo divjega prašiča (razen vodečih svinj), lisico in šakala. Srnjadi danes ne streljamo.

Varnost:
• Oranžno pokrivalo in brezrokavnik obvezno za vse, tudi za goste in gonjače.
• Strel samo v varni kot (30° od soseda), nikoli v smeri linije, ceste ali hiš.
• Puška je nabita le na stojišču, od signala za začetek do signala za konec pogona.
• Stojišča ne zapuščaš pred koncem pogona; obstreljeno divjad javiš vodji.

Signali: en dolg trobljaj začetek, trije kratki konec pogona.
Prva pomoč: Ana Zupan (torbica v avtu na zboru). Odvoz divjadi: Peter Novak.`

/** Vrne podatke ali vrže napako z opisom koraka. Pri zapisih brez .select() je rezultat prazen. */
const ok = <T>(r: { data: T; error: unknown }, kaj: string): NonNullable<T> => {
  if (r.error) throw new Error(`${kaj}: ${JSON.stringify(r.error)}`)
  return r.data as NonNullable<T>
}

async function main() {
  // --- prijava vseh (obstoječi se prijavijo, novi se registrirajo) ---
  const db: Record<string, Odjemalec> = {}
  const uid: Record<string, string> = {}
  for (const [k, c] of Object.entries(LJUDJE)) {
    const r = await clan(c.email, c.ime, c.priimek, c.tel)
    db[k] = r.db
    uid[k] = r.uid
  }
  const vodja = db.vodja!

  const ld = ok(await vodja.from('lovska_druzina').select('id').eq('ime', LD).single(), 'LD')
  const lovisce = ok(await vodja.from('lovisce').select('id').eq('ld_id', ld.id).limit(1).single(), 'lovišče')

  const obstojeci = ok(
    await vodja
      .from('lov')
      .select('id, naziv, stanje')
      .eq('ld_id', ld.id)
      .in('naziv', [NAZIV_DANES, NAZIV_JESEN]),
    'obstoječi lovi',
  )
  if (obstojeci.some((l) => l.stanje === 'koncan')) {
    console.log('Demo že obstaja (potrjen jesenski lov se ne da izbrisati). Ne spreminjam ničesar.')
    return
  }
  // nedokončan prejšnji zagon: lov vrnemo v osnutek in izbrišemo (kaskadno z udeležbo in pogoni)
  for (const l of obstojeci) {
    ok(await vodja.from('lov').update({ stanje: 'osnutek' }).eq('id', l.id), 'osnutek')
    ok(await vodja.from('lov').delete().eq('id', l.id), 'brisanje nedokončanega demo lova')
  }

  // --- člani in psi ---
  const clani = ok(await vodja.from('clanstvo').select('profil_id').eq('ld_id', ld.id), 'člani')
  const ze = new Set(clani.map((c) => c.profil_id))
  const novi = Object.entries(LJUDJE).filter(([k]) => !ze.has(uid[k]!))
  // vpis s povabilom (neposreden vpis v clanstvo baza zavrne)
  for (const [k, c] of novi) await vpisiVLd(vodja, ld.id, db[k]!, c.vloge ?? ['clan'])
  // pripravnik ima mentorja
  ok(
    await vodja
      .from('clanstvo')
      .update({ mentor_id: uid.franc! })
      .eq('ld_id', ld.id)
      .eq('profil_id', uid.rok!),
    'mentor',
  )
  const pes: Record<string, string> = {}
  for (const p of PSI) {
    const lastnik = db[p.lastnik]!
    const najden = ok(
      await lastnik
        .from('pes')
        .select('id')
        .eq('ld_id', ld.id)
        .eq('lastnik_id', uid[p.lastnik]!)
        .eq('ime', p.ime),
      'psi',
    )
    pes[p.lastnik] =
      najden[0]?.id ??
      ok(
        await lastnik
          .from('pes')
          .insert({
            ld_id: ld.id,
            lastnik_id: uid[p.lastnik]!,
            ime: p.ime,
            pasma: p.pasma,
            krvosledec: p.krvosledec,
          })
          .select('id')
          .single(),
        'pes',
      ).id
  }

  // --- stalne točke lovišča: stojišča obeh linij, preži, krmišče, zbirališče ---
  const stalne: Record<string, string> = {}
  const vrstice = [
    ...POGONI.flatMap((p) =>
      p.stojisca.flatMap((s, i) =>
        p.stevilke[i] ? [{ tip: 'stojisce' as const, stevilka: p.stevilke[i]!, ime: null, polozaj: s }] : [],
      ),
    ),
    { tip: 'preza' as const, stevilka: 'P3', ime: 'Preža na Gabrovici', polozaj: px(1520, 1100) },
    { tip: 'preza' as const, stevilka: 'P4', ime: 'Preža pod Lazom', polozaj: px(1455, 1600) },
    { tip: 'krmisce' as const, stevilka: null, ime: 'Krmišče Gabrovica', polozaj: px(1585, 1275) },
    { tip: 'zbiralisce' as const, stevilka: null, ime: 'Lovska koča Gabrovica', polozaj: ZBOR },
  ]
  const ze_tocke = ok(
    await vodja.from('stalna_tocka').select('id, stevilka, ime').eq('lovisce_id', lovisce.id),
    'stalne točke',
  )
  for (const v of vrstice) {
    const obstaja = ze_tocke.find((t) => (v.stevilka ? t.stevilka === v.stevilka : t.ime === v.ime))
    if (obstaja) {
      if (v.stevilka) stalne[v.stevilka] = obstaja.id
      continue
    }
    const r = ok(
      await vodja
        .from('stalna_tocka')
        .insert({
          lovisce_id: lovisce.id,
          tip: v.tip,
          stevilka: v.stevilka,
          ime: v.ime,
          polozaj: tocka(v.polozaj),
        })
        .select('id')
        .single(),
      'stalna točka',
    )
    if (v.stevilka) stalne[v.stevilka] = r.id
  }

  // --- lov danes ---
  const danes = new Date().toISOString().slice(0, 10)
  const lov = ok(
    await vodja
      .from('lov')
      .insert({
        ld_id: ld.id,
        lovisce_id: lovisce.id,
        naziv: NAZIV_DANES,
        datum: danes,
        zbor_cas: '07:30',
        zbor_kraj: tocka(ZBOR),
        zbor_opis: 'Pri lovski koči Gabrovica. Parkiranje ob gozdni cesti pod kočo.',
        opomba: 'Po lovu skupni obed v koči. Gostje naj prinesejo lovsko dovolilnico.',
        pravila: PRAVILA,
        vodja_id: uid.vodja!,
        namestnik_id: uid.marko!,
        stanje: 'objavljen',
        divji_prasic: true,
      })
      .select('id')
      .single(),
    'lov',
  )
  const zetoni = ok(await vodja.rpc('zetoni_lova', { p_lov: lov.id }), 'žetoni lova')[0]!
  ok(
    await vodja.from('udelezba').insert(
      [
        {
          lov_id: lov.id,
          profil_id: uid.vodja!,
          odgovor: 'pridem',
          odgovorjeno_ob: new Date().toISOString(),
          zelena_vloga: 'strelec',
        },
        ...Object.keys(LJUDJE)
          .filter((k) => k !== 'vodja')
          .map((k) => ({ lov_id: lov.id, profil_id: uid[k]! })),
      ],
      { defaultToNull: false },
    ),
    'vabila',
  )

  const pogoni = await ustvariPogone(vodja, lov.id, stalne)

  // odgovori: vsak sam (RPC), s psi in vlogo
  const odgovori: [Ime, 'pridem' | 'morda' | 'ne_pridem', 'strelec' | 'gonjac' | 'vodnik_psa', string?][] = [
    ['marko', 'pridem', 'strelec'],
    ['ana', 'pridem', 'strelec'],
    ['tone', 'pridem', 'strelec', pes.tone],
    ['peter', 'pridem', 'strelec'],
    ['franc', 'pridem', 'strelec'],
    ['gregor', 'pridem', 'strelec'],
    ['jure', 'pridem', 'strelec'],
    ['miha', 'pridem', 'vodnik_psa', pes.miha],
    ['nina', 'pridem', 'vodnik_psa', pes.nina],
    ['luka', 'pridem', 'gonjac'],
    ['rok', 'pridem', 'gonjac'],
    ['matej', 'morda', 'strelec'],
    ['bostjan', 'ne_pridem', 'strelec'],
  ]
  for (const [k, odgovor, vloga, p] of odgovori)
    ok(
      await db[k]!.rpc('odgovori_na_vabilo', {
        p_lov: lov.id,
        p_odgovor: odgovor,
        p_vloga: vloga,
        p_psi: p ? [p] : [],
        p_opomba: k === 'matej' ? 'Pridem, če se do petka vrnem s službene poti.' : undefined,
      }),
      `odgovor ${k}`,
    )
  // gostje: član pripelje gosta (osebna povezava), gonjača prideta prek povezave za goste
  ok(
    await db.marko!.rpc('dodaj_gosta', {
      p_lov: lov.id,
      p_ime: 'Igor Zajc',
      p_telefon: '041 300 912',
      p_vloga: 'strelec',
    }),
    'gost Igor',
  )
  ok(
    await db.ana!.rpc('dodaj_gosta', { p_lov: lov.id, p_ime: 'Klemen Mrak', p_vloga: 'gonjac' }),
    'gost Klemen',
  )
  for (const [ime, tel] of [
    ['Žiga Petek', '040 441 287'],
    ['Tim Lenarčič', '031 902 116'],
  ] as const) {
    const g = await gost()
    ok(
      await g.db.rpc('pridruzi_se_lovu', {
        p_zeton: zetoni.zeton_gostje,
        p_ime: ime,
        p_telefon: tel,
        p_vloga: 'gonjac',
      }),
      `gost ${ime}`,
    )
    ok(await g.db.rpc('potrdi_pravila', { p_lov: lov.id }), `pravila ${ime}`)
  }
  for (const k of [
    'vodja',
    'marko',
    'ana',
    'tone',
    'peter',
    'franc',
    'gregor',
    'jure',
    'miha',
    'nina',
    'luka',
    'rok',
  ] as Ime[])
    ok(await db[k]!.rpc('potrdi_pravila', { p_lov: lov.id }), `pravila ${k}`)

  const udelezba = await udelezbaPoImenu(vodja, lov.id, uid)
  // zbor: prisotnost (Jure zamuja), naloge, kontrolni seznam
  const zdaj = Date.now()
  for (const [k, u] of Object.entries(udelezba))
    if (u.odgovor === 'pridem' && k !== 'jure')
      ok(
        await vodja
          .from('udelezba')
          .update({ prisoten_ob: new Date(zdaj - 3600_000).toISOString() })
          .eq('id', u.id),
        'prisotnost',
      )
  await naloge(vodja, udelezba)
  ok(
    await vodja
      .from('lov')
      .update({
        stanje: 'v_teku',
        kontrolni_seznam: {
          nagovor: new Date(zdaj - 3000_000).toISOString(),
          pravila: new Date(zdaj - 2900_000).toISOString(),
          prva_pomoc: new Date(zdaj - 2800_000).toISOString(),
        },
      })
      .eq('id', lov.id),
    'zbor',
  )
  ok(
    await vodja
      .from('udelezba')
      .update({ mentor_udelezba_id: udelezba.franc!.id })
      .eq('id', udelezba.rok!.id),
    'mentor na lovu',
  )

  // pogon 1: Tone ima zaklenjeno zadnje stojišče (dostop z avtom), žreb, gonjači s potmi, nastavljači, objava
  const [p1, p2] = pogoni
  ok(
    await vodja
      .from('stojisce_pogona')
      .update({ zaklenjeno_za: udelezba.tone!.id })
      .eq('id', p1!.stojisca.at(-1)!),
    'zaklep',
  )
  const gonjaci = ['miha', 'nina', 'luka', 'rok', 'Klemen Mrak', 'Žiga Petek', 'Tim Lenarčič']
  for (const p of pogoni) {
    ok(await vodja.rpc('izvedi_zreb', { p_pogon: p.id }), 'žreb')
    await gonjaciSPotmi(
      vodja,
      p,
      gonjaci.map((g) => udelezba[g]!),
      100 + p.zap,
    )
  }
  await nastavljaci(vodja, p1!.id, [udelezba.marko!.id, udelezba.gregor!.id])
  ok(
    await vodja
      .from('pogon')
      .update({ razporeditev_objavljena: true, zacetek: new Date(zdaj - 1800_000).toISOString() })
      .eq('id', p1!.id),
    'objava',
  )

  // risbe lova in prvi odstrel
  ok(
    await vodja.from('risba').insert([
      {
        ld_id: ld.id,
        lov_id: lov.id,
        tip: 'crta',
        geom: crta([px(1312, 1030), px(1300, 1200), px(1312, 1360)]),
        barva: '#d6302b',
        ime: 'Za linijo ne streljamo (gozdna cesta)',
        vidnost: 'vsi',
      },
      {
        ld_id: ld.id,
        lov_id: lov.id,
        tip: 'poligon',
        geom: poligon([px(1500, 1195), px(1565, 1185), px(1585, 1255), px(1515, 1270)]),
        barva: '#e8a33d',
        ime: 'Gosto mladje: psi na vrvici',
        vidnost: 'vsi',
      },
      {
        ld_id: ld.id,
        lov_id: lov.id,
        tip: 'tocka',
        geom: tocka(px(1262, 1372)),
        barva: '#2f9a55',
        ime: 'Zbirno mesto za odstrel',
        vidnost: 'vsi',
      },
      {
        ld_id: ld.id,
        lov_id: lov.id,
        tip: 'besedilo',
        geom: tocka(px(1190, 1500)),
        barva: '#1d2320',
        ime: 'Kmetija: ne streljati proti hiši',
        vidnost: 'vodstvo',
      },
    ]),
    'risbe',
  )
  const st15 = p1!.polozaji[4]!
  ok(
    await vodja.from('dogodek').insert({
      lov_id: lov.id,
      pogon_id: p1!.id,
      tip: 'odstrel',
      cas: new Date(zdaj - 900_000).toISOString(),
      polozaj: tocka([st15[0] + 0.0003, st15[1] + 0.0006]),
      udelezba_id: udelezba.gregor!.id,
      vrsta: 'divji prašič',
      spol: 'm',
      starostni_razred: 'lanšček',
      opomba: 'Padel takoj, ~40 m pred stojiščem.',
    }),
    'odstrel',
  )
  void p2

  const jesen = await jesenskiLov(vodja, db, uid, lov.id, pes)
  console.log(`Demo pripravljen.\n  danes:  /lov/${lov.id}\n  jesen:  /lov/${jesen}/porocilo`)
}

type PogonDemo = {
  id: string
  zap: number
  stojisca: string[]
  polozaji: LL[]
  gonja: (i: number, n: number) => [LL, LL]
}

async function ustvariPogone(
  vodja: Odjemalec,
  lov: string,
  stalne: Record<string, string>,
): Promise<PogonDemo[]> {
  const izhod: PogonDemo[] = []
  for (const p of POGONI) {
    const pogon = ok(
      await vodja
        .from('pogon')
        .insert({
          lov_id: lov,
          zap_st: p.zap,
          ime: p.ime,
          obmocje: poligon([...p.obmocje]),
          smer_gonje: crta([...p.smer]),
          pot_gonjacev: vecCrt([...p.zbirnaPot]),
        })
        .select('id')
        .single(),
      'pogon',
    )
    const st = ok(
      await vodja
        .from('stojisce_pogona')
        .insert(
          p.stojisca.map((s, i) => ({
            pogon_id: pogon.id,
            stalna_tocka_id: p.stevilke[i] ? stalne[p.stevilke[i]!]! : null,
            oznaka: p.stevilke[i] ?? '28a',
            polozaj: tocka(s),
            zaporedje: i,
          })),
        )
        .select('id, zaporedje')
        .order('zaporedje'),
      'stojišča pogona',
    )
    izhod.push({
      id: pogon.id,
      zap: p.zap,
      stojisca: st.map((s) => s.id),
      polozaji: [...p.stojisca],
      gonja: p.gonja,
    })
  }
  return izhod
}

type U = { id: string; odgovor: string }
/** Udeležba po kratkem imenu člana (marko, ana …) ali po imenu gosta. */
async function udelezbaPoImenu(
  vodja: Odjemalec,
  lov: string,
  uid: Record<string, string>,
): Promise<Record<string, U>> {
  const vrstice = ok(
    await vodja.from('udelezba').select('id, profil_id, gost_ime, odgovor').eq('lov_id', lov),
    'udeležba',
  )
  const poUid = new Map(Object.entries(uid).map(([k, v]) => [v, k]))
  return Object.fromEntries(
    vrstice.map((v) => [
      (v.profil_id && poUid.get(v.profil_id)) || v.gost_ime || v.id,
      { id: v.id, odgovor: v.odgovor },
    ]),
  )
}

async function naloge(vodja: Odjemalec, u: Record<string, U>) {
  const n: [
    string,
    ('namestnik' | 'vodja_gonje' | 'nastavljac' | 'prva_pomoc' | 'odvoz' | 'krvosledec')[],
  ][] = [
    ['marko', ['namestnik', 'nastavljac']],
    ['gregor', ['nastavljac']],
    ['ana', ['prva_pomoc']],
    ['peter', ['odvoz']],
    ['miha', ['vodja_gonje', 'krvosledec']],
  ]
  for (const [k, dodatne] of n)
    if (u[k])
      ok(await vodja.from('udelezba').update({ dodatne_naloge: dodatne }).eq('id', u[k]!.id), 'naloge')
}

async function gonjaciSPotmi(vodja: Odjemalec, p: PogonDemo, gonjaci: U[], seme: number) {
  const vloge = ok(
    await vodja
      .from('udelezba')
      .select('id, zelena_vloga')
      .in(
        'id',
        gonjaci.map((g) => g.id),
      ),
    'vloge',
  )
  const vloga = new Map(vloge.map((v) => [v.id, v.zelena_vloga]))
  ok(
    await vodja.from('razporeditev').insert(
      gonjaci.map((g, i) => {
        const [od, do_] = p.gonja(i, gonjaci.length)
        return {
          pogon_id: p.id,
          udelezba_id: g.id,
          vloga: vloga.get(g.id) === 'vodnik_psa' ? ('vodnik_psa' as const) : ('gonjac' as const),
          pot: crta(potGonjaca(od, do_, seme + i)),
        }
      }),
    ),
    'gonjači',
  )
}

/** Dva nastavljača: prvi pelje levo polovico linije, drugi desno. */
async function nastavljaci(vodja: Odjemalec, pogon: string, kdo: [string, string]) {
  const r = ok(
    await vodja
      .from('razporeditev')
      .select('id, stojisce:stojisce_pogona(zaporedje)')
      .eq('pogon_id', pogon)
      .eq('vloga', 'strelec')
      .not('stojisce_pogona_id', 'is', null),
    'razporeditev',
  ) as unknown as { id: string; stojisce: { zaporedje: number } | null }[]
  for (const v of r)
    ok(
      await vodja
        .from('razporeditev')
        .update({ nastavljac_id: (v.stojisce?.zaporedje ?? 0) < 5 ? kdo[0] : kdo[1] })
        .eq('id', v.id),
      'nastavljač',
    )
}

async function jesenskiLov(
  vodja: Odjemalec,
  db: Record<string, Odjemalec>,
  uid: Record<string, string>,
  predloga: string,
  pes: Record<string, string>,
): Promise<string> {
  const lov = ok(
    await vodja.rpc('kopiraj_lov', { p_lov: predloga, p_datum: DATUM_JESEN, p_naziv: NAZIV_JESEN }),
    'kopija',
  ) as string
  ok(
    await vodja.from('lov').update({ stanje: 'objavljen', namestnik_id: uid.marko! }).eq('id', lov),
    'objava jesen',
  )
  ok(
    await vodja.from('udelezba').insert(
      Object.keys(LJUDJE)
        .filter((k) => k !== 'vodja')
        .map((k) => ({ lov_id: lov, profil_id: uid[k]! })),
    ),
    'vabila jesen',
  )
  const odgovori: [Ime, 'pridem' | 'ne_pridem', 'strelec' | 'gonjac' | 'vodnik_psa', string?][] = [
    ['marko', 'pridem', 'strelec'],
    ['ana', 'pridem', 'strelec'],
    ['tone', 'pridem', 'strelec', pes.tone],
    ['peter', 'pridem', 'strelec'],
    ['gregor', 'pridem', 'strelec'],
    ['jure', 'pridem', 'strelec'],
    ['matej', 'pridem', 'strelec'],
    ['bostjan', 'pridem', 'strelec'],
    ['miha', 'pridem', 'vodnik_psa', pes.miha],
    ['nina', 'pridem', 'vodnik_psa', pes.nina],
    ['luka', 'pridem', 'gonjac'],
    ['rok', 'pridem', 'gonjac'],
    ['franc', 'ne_pridem', 'strelec'],
  ]
  for (const [k, odgovor, vloga, p] of odgovori)
    ok(
      await db[k]!.rpc('odgovori_na_vabilo', {
        p_lov: lov,
        p_odgovor: odgovor,
        p_vloga: vloga,
        p_psi: p ? [p] : [],
      }),
      `jesen ${k}`,
    )
  ok(
    await db.peter!.rpc('dodaj_gosta', {
      p_lov: lov,
      p_ime: 'Andrej Golob',
      p_telefon: '040 118 552',
      p_vloga: 'gonjac',
    }),
    'gost jesen',
  )

  const u = await udelezbaPoImenu(vodja, lov, uid)
  const zbor = new Date(`${DATUM_JESEN}T07:35:00+01:00`).toISOString()
  for (const v of Object.values(u))
    if (v.odgovor === 'pridem')
      ok(
        await vodja.from('udelezba').update({ prisoten_ob: zbor, pravila_potrjena_ob: zbor }).eq('id', v.id),
        'prisotnost jesen',
      )
  await naloge(vodja, u)
  ok(
    await vodja
      .from('lov')
      .update({
        kontrolni_seznam: Object.fromEntries(
          ['nagovor', 'pravila', 'prva_pomoc', 'odvoz', 'razkuzevanje'].map((k) => [k, zbor]),
        ),
      })
      .eq('id', lov),
    'seznam jesen',
  )

  const pogoni = ok(
    await vodja.from('pogon').select('id, zap_st').eq('lov_id', lov).order('zap_st'),
    'pogoni jesen',
  )
  const casi = [
    ['08:20', '10:05'],
    ['10:50', '12:30'],
  ]
  const zadetki: Record<
    number,
    { kdo: string; vrsta: string; spol: 'm' | 'z'; starost: string; ura: string; opomba?: string }[]
  > = {
    1: [
      { kdo: 'gregor', vrsta: 'divji prašič', spol: 'z', starost: 'odrasel', ura: '09:12' },
      { kdo: 'jure', vrsta: 'divji prašič', spol: 'm', starost: 'mladič', ura: '09:14' },
      { kdo: 'ana', vrsta: 'lisica', spol: 'm', starost: 'odrasel', ura: '09:40' },
    ],
    2: [
      {
        kdo: 'matej',
        vrsta: 'divji prašič',
        spol: 'm',
        starost: 'lanšček',
        ura: '11:32',
        opomba: 'Obstreljen, po 150 m dosledil Bor (Miha Krajnc).',
      },
    ],
  }
  for (const [i, p] of pogoni.entries()) {
    const demo = POGONI[i]!
    ok(await vodja.rpc('izvedi_zreb', { p_pogon: p.id }), 'žreb jesen')
    await gonjaciSPotmi(
      vodja,
      { id: p.id, zap: p.zap_st, stojisca: [], polozaji: [...demo.stojisca], gonja: demo.gonja },
      ['miha', 'nina', 'luka', 'rok', 'Andrej Golob'].map((g) => u[g]!),
      200 + p.zap_st,
    )
    const [zac, kon] = casi[i]!
    ok(
      await vodja
        .from('pogon')
        .update({
          razporeditev_objavljena: true,
          zacetek: new Date(`${DATUM_JESEN}T${zac}:00+01:00`).toISOString(),
          konec: new Date(`${DATUM_JESEN}T${kon}:00+01:00`).toISOString(),
        })
        .eq('id', p.id),
      'objava jesen',
    )
    // odstrel na stojišču strelca, ki ga je določil žreb
    const razp = ok(
      await vodja
        .from('razporeditev')
        .select('udelezba_id, stojisce:stojisce_pogona(zaporedje)')
        .eq('pogon_id', p.id)
        .eq('vloga', 'strelec'),
      'razporeditev jesen',
    ) as unknown as { udelezba_id: string; stojisce: { zaporedje: number } | null }[]
    for (const z of zadetki[p.zap_st] ?? []) {
      const kje = razp.find((r) => r.udelezba_id === u[z.kdo]!.id)?.stojisce?.zaporedje ?? 4
      const s = demo.stojisca[kje]!
      ok(
        await vodja.from('dogodek').insert({
          lov_id: lov,
          pogon_id: p.id,
          tip: 'odstrel',
          cas: new Date(`${DATUM_JESEN}T${z.ura}:00+01:00`).toISOString(),
          polozaj: tocka([s[0] + 0.0002, s[1] + 0.0005]),
          udelezba_id: u[z.kdo]!.id,
          vrsta: z.vrsta,
          spol: z.spol,
          starostni_razred: z.starost,
          opomba: z.opomba ?? null,
        }),
        'odstrel jesen',
      )
    }
  }
  ok(
    await vodja.rpc('potrdi_porocilo', {
      p_lov: lov,
      p_opombe:
        'Lov brez posebnosti. Udeležba 9 strelcev in 5 v gonji (2 vodnika psov), vreme suho, rahel veter z zahoda. ' +
        'Obstreljenega prašiča v pogonu Pod Lazom je pes dosledil v 20 minutah. Divjad oddana v hladilnico LD.',
    }),
    'poročilo',
  )
  return lov
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
