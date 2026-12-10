// RLS in RPC prek pravega API z dejanskimi prijavami (dopolnjuje supabase/tests/rls.sql).
// Vsak zagon ustvari svojo LD z naključnim imenom, zato se testi ne motijo med seboj.
import { beforeAll, describe, expect, it } from 'vitest'
import { clan, gost, nakljucno, vpisiVLd, type Odjemalec } from './odjemalci'

type Udelezenec = { db: Odjemalec; uid: string }
let skrbnik: Udelezenec,
  gospodar: Udelezenec,
  vodja: Udelezenec,
  c: Udelezenec,
  tujec: Udelezenec,
  g: Udelezenec
let ld: string, lovisce: string, lov: string, pogon: string, zetonGostje: string

const n = nakljucno()
const tocka = (lng: number, lat: number) => `SRID=4326;POINT(${lng} ${lat})`

beforeAll(async () => {
  ;[skrbnik, gospodar, vodja, c, tujec] = await Promise.all([
    clan(`skrbnik-${n}@lov.test`, 'Stane', 'Skrbnik'),
    clan(`gospodar-${n}@lov.test`, 'Gorazd', 'Gospodar'),
    clan(`vodja-${n}@lov.test`, 'Vid', 'Vodja'),
    clan(`clan-${n}@lov.test`, 'Cene', 'Član', '041 000 000'),
    clan(`tujec-${n}@lov.test`, 'Tone', 'Tujec'),
  ])
  g = await gost()

  const r = await skrbnik.db.rpc('ustvari_ld', { p_ime: `LD Test ${n}` })
  expect(r.error).toBeNull()
  ld = r.data!
  await vpisiVLd(skrbnik.db, ld, gospodar.db, ['gospodar', 'clan'])
  await vpisiVLd(skrbnik.db, ld, vodja.db, ['vodja_lova', 'clan'])
  await vpisiVLd(skrbnik.db, ld, c.db, ['clan'])
})

describe('LD in člani', () => {
  it('tujec ne vidi LD, član jo vidi', async () => {
    expect((await tujec.db.from('lovska_druzina').select('id').eq('id', ld)).data).toHaveLength(0)
    expect((await c.db.from('lovska_druzina').select('id').eq('id', ld)).data).toHaveLength(1)
  })
  it('član ne more spremeniti svoje vloge, skrbnik lahko', async () => {
    const poskus = await c.db
      .from('clanstvo')
      .update({ vloge: ['skrbnik'] })
      .eq('ld_id', ld)
      .eq('profil_id', c.uid)
      .select()
    expect(poskus.data ?? []).toHaveLength(0)
    const skrb = await skrbnik.db
      .from('clanstvo')
      .update({ vloge: ['clan'] })
      .eq('ld_id', ld)
      .eq('profil_id', c.uid)
      .select()
    expect(skrb.data).toHaveLength(1)
  })
  it('član ne doda člana', async () => {
    const r = await c.db.from('clanstvo').insert({ ld_id: ld, profil_id: tujec.uid })
    expect(r.error?.code).toBe('42501')
  })
  it('telefon člana vidijo člani, tujec ne', async () => {
    expect((await vodja.db.from('profil').select('telefon').eq('id', c.uid).single()).data?.telefon).toBe(
      '041 000 000',
    )
    expect((await tujec.db.from('profil').select('id').eq('id', c.uid)).data).toHaveLength(0)
  })
  it('povabilo s povezavo: tujec se pridruži', async () => {
    const pov = await skrbnik.db.from('povabilo_clan').insert({ ld_id: ld }).select('zeton').single()
    expect(pov.error).toBeNull()
    const info = await tujec.db.rpc('povabilo_info', { p_zeton: pov.data!.zeton })
    expect(info.data?.[0]?.veljavno).toBe(true)
    const sprejem = await tujec.db.rpc('sprejmi_povabilo', { p_zeton: pov.data!.zeton })
    expect(sprejem.data).toBe(ld)
    // drugič ne gre (že uporabljeno za drugega) – izstopi in ga vrni v izhodiščno stanje
    await tujec.db.from('clanstvo').delete().eq('ld_id', ld).eq('profil_id', tujec.uid)
  })
})

describe('lovišče', () => {
  it('piše samo vodstvo LD', async () => {
    const r1 = await c.db.from('lovisce').insert({ ld_id: ld, ime: 'Ne sme' })
    expect(r1.error?.code).toBe('42501')
    const r2 = await gospodar.db.from('lovisce').insert({ ld_id: ld, ime: 'Lovišče' }).select('id').single()
    expect(r2.error).toBeNull()
    lovisce = r2.data!.id
    const t = await gospodar.db.from('stalna_tocka').insert([
      { lovisce_id: lovisce, stevilka: '1', polozaj: tocka(14.3472, 45.8777) },
      { lovisce_id: lovisce, stevilka: '2', polozaj: tocka(14.3463, 45.8785) },
      { lovisce_id: lovisce, stevilka: '3', polozaj: tocka(14.3461, 45.8795) },
    ])
    expect(t.error).toBeNull()
  })
  it('geometrija se vrne kot GeoJSON', async () => {
    const r = await c.db.from('stalna_tocka').select('polozaj').eq('lovisce_id', lovisce).limit(1).single()
    expect((r.data!.polozaj as { type: string }).type).toBe('Point')
  })
})

describe('lov, vabila in gostje', () => {
  it('vodja ustvari lov zase, ne za drugega; član ne', async () => {
    const d = new Date().toISOString().slice(0, 10)
    expect(
      (
        await c.db
          .from('lov')
          .insert({ ld_id: ld, lovisce_id: lovisce, naziv: 'X', datum: d, vodja_id: c.uid })
      ).error?.code,
    ).toBe('42501')
    expect(
      (
        await vodja.db
          .from('lov')
          .insert({ ld_id: ld, lovisce_id: lovisce, naziv: 'X', datum: d, vodja_id: gospodar.uid })
      ).error?.code,
    ).toBe('42501')
    const r = await vodja.db
      .from('lov')
      .insert({
        ld_id: ld,
        lovisce_id: lovisce,
        naziv: 'Skupni lov',
        datum: d,
        vodja_id: vodja.uid,
        stanje: 'objavljen',
      })
      .select('id')
      .single()
    expect(r.error).toBeNull()
    lov = r.data!.id
    const z = await vodja.db.rpc('zetoni_lova', { p_lov: lov })
    expect(z.error).toBeNull()
    zetonGostje = z.data![0]!.zeton_gostje
    await vodja.db.from('udelezba').insert([
      { lov_id: lov, profil_id: vodja.uid, odgovor: 'pridem', zelena_vloga: 'strelec' },
      { lov_id: lov, profil_id: c.uid, odgovor: 'vabljen', zelena_vloga: null },
    ])
    const p = await vodja.db.from('pogon').insert({ lov_id: lov, zap_st: 1 }).select('id').single()
    pogon = p.data!.id
    const tocke = await vodja.db
      .from('stalna_tocka')
      .select('id, stevilka, polozaj')
      .eq('lovisce_id', lovisce)
    const s = await vodja.db.from('stojisce_pogona').insert(
      tocke.data!.map((t) => ({
        pogon_id: pogon,
        stalna_tocka_id: t.id,
        oznaka: t.stevilka!,
        polozaj: t.polozaj,
      })),
    )
    expect(s.error).toBeNull()
  })
  it('tujec ne vidi lova; član ga vidi; člana neposredno ne more spremeniti udeležbe', async () => {
    expect((await tujec.db.from('lov').select('id').eq('id', lov)).data).toHaveLength(0)
    expect((await c.db.from('lov').select('id').eq('id', lov)).data).toHaveLength(1)
    const u = await c.db
      .from('udelezba')
      .update({ prisoten_ob: new Date().toISOString() })
      .eq('lov_id', lov)
      .eq('profil_id', c.uid)
      .select('id')
    expect(u.data ?? []).toHaveLength(0)
  })
  it('član odgovori prek RPC', async () => {
    const r = await c.db.rpc('odgovori_na_vabilo', { p_lov: lov, p_odgovor: 'pridem', p_vloga: 'strelec' })
    expect(r.error).toBeNull()
    expect(r.data?.odgovor).toBe('pridem')
  })
  it('gost se pridruži s povezavo in vidi lov', async () => {
    expect((await g.db.from('lov').select('id').eq('id', lov)).data).toHaveLength(0)
    const r = await g.db.rpc('pridruzi_se_lovu', {
      p_zeton: zetonGostje,
      p_ime: 'Gašper Gost',
      p_vloga: 'gonjac',
    })
    expect(r.error).toBeNull()
    expect((await g.db.from('lov').select('id').eq('id', lov)).data).toHaveLength(1)
    expect((await g.db.rpc('ustvari_ld', { p_ime: 'LD gosta' })).error?.code).toBe('42501')
  })
})

describe('varnost po reviziji (migracija 07)', () => {
  it('žetone lova vidi samo vodstvo prek RPC; odjemalec jih ne nastavi', async () => {
    expect((await c.db.rpc('zetoni_lova', { p_lov: lov })).error?.code).toBe('42501')
    expect((await g.db.rpc('zetoni_lova', { p_lov: lov })).error?.code).toBe('42501')
    const z = await vodja.db.rpc('zetoni_lova', { p_lov: lov })
    expect(z.data?.[0]?.zeton_gostje).toBe(zetonGostje)
    await vodja.db.from('lov').update({ zeton_gostje: 'slab' }).eq('id', lov)
    expect((await vodja.db.rpc('zetoni_lova', { p_lov: lov })).data?.[0]?.zeton_gostje).toBe(zetonGostje)
  })
  it('žetonov ni mogoče prebrati iz tabel, niti vodji', async () => {
    expect((await vodja.db.from('lov').select('zeton_gostje').eq('id', lov)).error?.code).toBe('42501')
    expect((await vodja.db.from('lov').select('*').eq('id', lov)).error?.code).toBe('42501')
    expect((await vodja.db.from('udelezba').select('zeton_prevzema').eq('lov_id', lov)).error?.code).toBe(
      '42501',
    )
    expect((await vodja.db.from('lov').select('id, naziv').eq('id', lov)).data).toHaveLength(1)
  })
  it('gost s povezavo kot strelec čaka potrditev vodje', async () => {
    const g2 = await gost()
    const r = await g2.db.rpc('pridruzi_se_lovu', {
      p_zeton: zetonGostje,
      p_ime: 'Sam Strelec',
      p_vloga: 'strelec',
    })
    expect(r.error).toBeNull()
    const u = await vodja.db.from('udelezba').select('vloga_potrjena').eq('id', r.data!).single()
    expect(u.data?.vloga_potrjena).toBe(false)
    // do potrditve ga žreb izpusti; vodja ga lahko potrdi
    const p = await vodja.db.from('udelezba').update({ vloga_potrjena: true }).eq('id', r.data!).select('id')
    expect(p.data).toHaveLength(1)
    await vodja.db.from('udelezba').delete().eq('id', r.data!)
  })
  it('vodja ne doda ne-člana kot udeleženca; skrbnik ne vpiše člana mimo povabila', async () => {
    expect((await vodja.db.from('udelezba').insert({ lov_id: lov, profil_id: tujec.uid })).error?.code).toBe(
      '42501',
    )
    expect((await skrbnik.db.from('clanstvo').insert({ ld_id: ld, profil_id: tujec.uid })).error?.code).toBe(
      '42501',
    )
  })
})

describe('žreb in objava', () => {
  it('samo vodstvo; razporeditev skrita do objave', async () => {
    expect((await c.db.rpc('izvedi_zreb', { p_pogon: pogon })).error?.code).toBe('42501')
    const z = await vodja.db.rpc('izvedi_zreb', { p_pogon: pogon })
    expect(z.error).toBeNull()
    expect((z.data as { dodeljenih: number }).dodeljenih).toBe(2)
    expect((await c.db.from('razporeditev').select('id').eq('pogon_id', pogon)).data).toHaveLength(0)
    expect((await vodja.db.from('razporeditev').select('id').eq('pogon_id', pogon)).data).toHaveLength(2)
    await vodja.db.from('pogon').update({ razporeditev_objavljena: true }).eq('id', pogon)
    expect((await c.db.from('razporeditev').select('id').eq('pogon_id', pogon)).data).toHaveLength(2)
  })
  it('paket lova ne razkrije žetonov', async () => {
    const p = await c.db.rpc('paket_lova', { p_lov: lov })
    const paket = p.data as { lov: Record<string, unknown>; pogoni: { stojisca: unknown[] }[] }
    expect(paket.pogoni[0]!.stojisca).toHaveLength(3)
    expect(paket.lov.zeton_gostje).toBeUndefined()
  })
})

describe('risbe in zaklep', () => {
  it('vidnost risb', async () => {
    const geom = tocka(14.347, 45.878)
    await c.db.from('risba').insert([
      { lov_id: lov, tip: 'tocka', geom, vidnost: 'jaz' },
      { lov_id: lov, tip: 'tocka', geom, vidnost: 'vodstvo' },
      { lov_id: lov, tip: 'tocka', geom, vidnost: 'vsi' },
    ])
    expect((await c.db.from('risba').select('id').eq('lov_id', lov)).data).toHaveLength(3)
    expect((await vodja.db.from('risba').select('id').eq('lov_id', lov)).data).toHaveLength(2)
    expect((await g.db.from('risba').select('id').eq('lov_id', lov)).data).toHaveLength(1)
  })
  it('po potrditvi poročila je lov zaklenjen', async () => {
    expect((await c.db.rpc('potrdi_porocilo', { p_lov: lov })).error?.code).toBe('42501')
    expect((await vodja.db.rpc('potrdi_porocilo', { p_lov: lov })).error).toBeNull()
    const d = await vodja.db.from('dogodek').insert({ lov_id: lov, tip: 'odstrel', vrsta: 'srna' })
    expect(d.error?.code).toBe('23514')
  })
})
