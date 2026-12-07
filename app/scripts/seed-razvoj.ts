// Razvojni podatki prek API (ne SQL): testni člani, LD »Testna dolina«, lovišče in stojišča iz dema,
// en lov s pogonom. Zagon: npx vite-node scripts/seed-razvoj.ts (rabi .env.local in Confirm email = OFF).
// Ponoven zagon uporabi obstoječe račune in ustvari novo LD.
import { readFileSync } from 'node:fs'
import { loadEnv } from 'vite'
import { clan } from '../tests/odjemalci'

Object.assign(process.env, loadEnv('development', process.cwd(), ''))

type Lastnost = { vrsta: string; st?: number }
type Znacilnost = { properties: Lastnost; geometry: { type: string; coordinates: number[] | number[][] } }

const CLANI = [
  ['vodja@lov.test', 'Janez', 'Vodja', '040 000 001'],
  ['marko@lov.test', 'Marko', 'Kovač', '040 000 002'],
  ['ana@lov.test', 'Ana', 'Zupan', '040 000 003'],
  ['tone@lov.test', 'Tone', 'Horvat', '040 000 004'],
  ['miha@lov.test', 'Miha', 'Krajnc', '040 000 005'],
  ['peter@lov.test', 'Peter', 'Novak', '040 000 006'],
  ['luka@lov.test', 'Luka', 'Potočnik', '040 000 007'],
] as const

async function main() {
  const ljudje = []
  for (const [email, ime, priimek, tel] of CLANI) ljudje.push(await clan(email, ime, priimek, tel))
  const vodja = ljudje[0]!
  const db = vodja.db

  const ld = (await db.rpc('ustvari_ld', { p_ime: 'LD Testna dolina', p_sedez: 'Testna vas' })).data!
  await db.from('clanstvo').insert(
    ljudje
      .slice(1)
      .map((l, i) => ({
        ld_id: ld,
        profil_id: l.uid,
        vloge:
          i === 0
            ? (['vodja_lova', 'clan'] as const)
            : i === 5
              ? (['pripravnik'] as const)
              : (['clan'] as const),
      }))
      .map((v) => ({ ...v, vloge: [...v.vloge] })),
  )
  const lovisce = (
    await db
      .from('lovisce')
      .insert({
        ld_id: ld,
        ime: 'Lovišče Testna dolina',
        meja: 'SRID=4326;MULTIPOLYGON(((14.3215 45.8612,14.3772 45.8618,14.3779 45.8995,14.3221 45.8990,14.3215 45.8612)))',
      })
      .select('id')
      .single()
  ).data!.id

  const pogon = JSON.parse(readFileSync('../demo/podatki/pogon.geojson', 'utf8')) as {
    features: Znacilnost[]
  }
  const tocke = pogon.features
    .filter((f) => f.properties.vrsta === 'stojisce' || f.properties.vrsta === 'zbiralisce')
    .map((f) => {
      const [lng, lat] = f.geometry.coordinates as number[]
      return f.properties.vrsta === 'stojisce'
        ? {
            lovisce_id: lovisce,
            tip: 'stojisce' as const,
            stevilka: String(f.properties.st),
            polozaj: `SRID=4326;POINT(${lng} ${lat})`,
          }
        : {
            lovisce_id: lovisce,
            tip: 'zbiralisce' as const,
            ime: 'Zbirališče pri koči',
            polozaj: `SRID=4326;POINT(${lng} ${lat})`,
          }
    })
  const r = await db.from('stalna_tocka').insert(tocke)
  if (r.error) throw r.error
  console.log(
    `LD ${ld}, lovišče ${lovisce}, ${tocke.length} stalnih točk. Prijava: vodja@lov.test (geslo v .env.local).`,
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
