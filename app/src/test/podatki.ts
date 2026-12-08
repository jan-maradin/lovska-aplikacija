import { PODATKI, RPC, UID } from './lazniSupabase'

const LD = 'ld-1'
const LOV = 'lov-1'
const tocka = (lng: number, lat: number) => ({ type: 'Point', coordinates: [lng, lat] })
const sled = {
  razlicica: 1,
  spremenjeno: '2027-01-01T08:00:00Z',
  ustvarjeno: '2027-01-01T08:00:00Z',
  ustvaril: UID,
}
const profil = (id: string, ime: string, priimek: string, telefon: string | null = null) => ({
  id,
  ime,
  priimek,
  telefon,
})

export function napolni() {
  PODATKI.profil = [{ ...profil(UID, 'Janez', 'Vodja', '040 000 001'), je_gost: false, ...sled }]
  PODATKI.clanstvo = [
    {
      id: 'c1',
      ld_id: LD,
      profil_id: UID,
      vloge: ['skrbnik', 'gospodar', 'vodja_lova', 'clan'],
      lovska_druzina: { id: LD, ime: 'LD Testna dolina', sedez: null },
      profil: profil(UID, 'Janez', 'Vodja', '040 000 001'),
    },
    {
      id: 'c2',
      ld_id: LD,
      profil_id: 'p2',
      vloge: ['clan'],
      lovska_druzina: { id: LD, ime: 'LD Testna dolina', sedez: null },
      profil: profil('p2', 'Ana', 'Zupan', '040 000 003'),
    },
  ]
  PODATKI.povabilo_clan = [
    {
      id: 'pv1',
      ld_id: LD,
      email: 'nov@lov.test',
      vloge: ['clan'],
      potece: '2027-02-01T00:00:00Z',
      zeton: 'abc',
      sprejel: null,
      preklicano: false,
      ...sled,
    },
  ]
  PODATKI.pes = [
    {
      id: 'pes1',
      ld_id: LD,
      lastnik_id: UID,
      ime: 'Aron',
      pasma: 'bavarski barvar',
      krvosledec: true,
      cip: null,
      lastnik: profil(UID, 'Janez', 'Vodja'),
      ...sled,
    },
  ]
  PODATKI.lovisce = [
    {
      id: 'lv1',
      ld_id: LD,
      ime: 'Lovišče Testna dolina',
      meja: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [14.32, 45.86],
              [14.37, 45.86],
              [14.37, 45.89],
              [14.32, 45.86],
            ],
          ],
        ],
      },
      ...sled,
    },
  ]
  PODATKI.stalna_tocka = [
    {
      id: 't1',
      lovisce_id: 'lv1',
      tip: 'stojisce',
      stevilka: '1',
      ime: null,
      opomba: 'Pri bukvi',
      foto_pot: null,
      aktivna: true,
      polozaj: tocka(14.3472, 45.8777),
      ...sled,
    },
    {
      id: 't2',
      lovisce_id: 'lv1',
      tip: 'zbiralisce',
      stevilka: null,
      ime: 'Koča',
      opomba: null,
      foto_pot: null,
      aktivna: true,
      polozaj: tocka(14.3474, 45.8767),
      ...sled,
    },
  ]
  const lov = {
    id: LOV,
    ld_id: LD,
    lovisce_id: 'lv1',
    naziv: 'Skupni lov na prašiča',
    datum: '2027-01-09',
    zbor_cas: '07:30:00',
    zbor_kraj: tocka(14.3474, 45.8767),
    zbor_opis: 'Pri koči',
    opomba: 'Malica po lovu.',
    pravila: 'Streljamo prašiča.\nStojišča ne zapuščaš.',
    vodja_id: UID,
    namestnik_id: null,
    stanje: 'objavljen',
    rok_prijave: null,
    max_mest: 20,
    predloga_iz: null,
    zeton_gostje: 'g',
    zeton_zbor: 'z',
    divji_prasic: true,
    kontrolni_seznam: { nagovor: '2027-01-09T07:40:00Z' },
    lovska_druzina: { ime: 'LD Testna dolina' },
    lovisce: { id: 'lv1', ime: 'Lovišče Testna dolina' },
    ...sled,
  }
  const udelezba = [
    {
      id: 'u1',
      lov_id: LOV,
      profil_id: UID,
      gost_ime: null,
      gost_telefon: null,
      gostitelj_id: null,
      je_gost: false,
      zeton_prevzema: null,
      odgovor: 'pridem',
      odgovorjeno_ob: null,
      zelena_vloga: 'strelec',
      dodatne_naloge: ['nastavljac'],
      prisoten_ob: '2027-01-09T07:35:00Z',
      pravila_potrjena_ob: null,
      mentor_udelezba_id: null,
      opomba: null,
      profil: profil(UID, 'Janez', 'Vodja', '040'),
      psi: [{ id: 'up1', pes_id: 'pes1', ime_psa: null, pes: { ime: 'Aron' } }],
      ...sled,
    },
    {
      id: 'u2',
      lov_id: LOV,
      profil_id: 'p2',
      gost_ime: null,
      gost_telefon: null,
      gostitelj_id: null,
      je_gost: false,
      zeton_prevzema: null,
      odgovor: 'pridem',
      odgovorjeno_ob: null,
      zelena_vloga: 'strelec',
      dodatne_naloge: [],
      prisoten_ob: null,
      pravila_potrjena_ob: null,
      mentor_udelezba_id: null,
      opomba: null,
      profil: profil('p2', 'Ana', 'Zupan'),
      psi: [],
      ...sled,
    },
    {
      id: 'u3',
      lov_id: LOV,
      profil_id: null,
      gost_ime: 'Gašper Gost',
      gost_telefon: '031',
      gostitelj_id: UID,
      je_gost: true,
      zeton_prevzema: 'q',
      odgovor: 'pridem',
      odgovorjeno_ob: null,
      zelena_vloga: 'gonjac',
      dodatne_naloge: [],
      prisoten_ob: null,
      pravila_potrjena_ob: null,
      mentor_udelezba_id: null,
      opomba: null,
      profil: null,
      psi: [],
      ...sled,
    },
  ]
  PODATKI.lov = [{ ...lov, udelezba }]
  PODATKI.udelezba = udelezba
  PODATKI.pogon = [
    {
      id: 'pg1',
      lov_id: LOV,
      zap_st: 1,
      ime: 'Pogon 1',
      obmocje: null,
      smer_gonje: null,
      pot_gonjacev: null,
      zacetek: null,
      konec: null,
      razporeditev_objavljena: true,
      stojisca: [
        {
          id: 's1',
          pogon_id: 'pg1',
          stalna_tocka_id: 't1',
          oznaka: '1',
          polozaj: tocka(14.3472, 45.8777),
          zaporedje: 0,
          zaklenjeno_za: null,
          ...sled,
        },
        {
          id: 's2',
          pogon_id: 'pg1',
          stalna_tocka_id: null,
          oznaka: '2',
          polozaj: tocka(14.3463, 45.8785),
          zaporedje: 1,
          zaklenjeno_za: 'u2',
          ...sled,
        },
      ],
      ...sled,
    },
  ]
  PODATKI.razporeditev = [
    {
      id: 'r1',
      pogon_id: 'pg1',
      udelezba_id: 'u1',
      vloga: 'strelec',
      stojisce_pogona_id: 's1',
      nastavljac_id: null,
      iz_zreba: true,
      ...sled,
    },
    {
      id: 'r2',
      pogon_id: 'pg1',
      udelezba_id: 'u2',
      vloga: 'strelec',
      stojisce_pogona_id: 's2',
      nastavljac_id: 'u1',
      iz_zreba: false,
      ...sled,
    },
    {
      id: 'r3',
      pogon_id: 'pg1',
      udelezba_id: 'u3',
      vloga: 'gonjac',
      stojisce_pogona_id: null,
      nastavljac_id: null,
      iz_zreba: false,
      pot: {
        type: 'LineString',
        coordinates: [
          [14.344, 45.876],
          [14.345, 45.879],
          [14.343, 45.882],
        ],
      },
      ...sled,
    },
  ]
  PODATKI.dogodek = [
    {
      id: 'd1',
      lov_id: LOV,
      pogon_id: 'pg1',
      tip: 'odstrel',
      cas: '2027-01-09T10:15:00Z',
      polozaj: null,
      udelezba_id: 'u2',
      vrsta: 'divji prašič',
      spol: 'm',
      starostni_razred: 'lanšček',
      opomba: null,
      ...sled,
    },
  ]
  PODATKI.porocilo = []
  PODATKI.risba = []
  RPC.povabilo_info = [{ ld_ime: 'LD Testna dolina', vloge: ['clan'], veljavno: true }]
  RPC.lov_po_zetonu = [
    {
      lov_id: 'lov-1',
      naziv: 'Skupni lov na prašiča',
      datum: '2027-01-09',
      zbor_cas: '07:30',
      ld_ime: 'LD Testna dolina',
      vrsta: 'gost',
      odprt: true,
    },
  ]
}
