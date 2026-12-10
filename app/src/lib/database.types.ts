/* eslint-disable */
// Generirano iz Supabase (generate_typescript_types), projekt dvhawcijjarlyrakwpsw, 8. 12. 2026.
// Ne urejaj ročno; po spremembi sheme generiraj znova. Odstranjen je le ključ __InternalSupabase,
// ki ga uporabljena različica supabase-js še ne pozna. Geometrijski stolpci so `unknown`
// (PostgREST jih vrne kot GeoJSON, zapisujemo jih kot EWKT); tipiziramo jih v src/lib/geo.ts.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Sled = { razlicica: number; spremenjeno: string; ustvaril: string | null; ustvarjeno: string }
type SledIns = { razlicica?: number; spremenjeno?: string; ustvaril?: string | null; ustvarjeno?: string }
type E = Database['public']['Enums']

export type Database = {
  public: {
    Tables: {
      clanstvo: {
        Row: Sled & {
          id: string
          ld_id: string
          mentor_id: string | null
          profil_id: string
          vloge: E['vloga_ld'][]
        }
        Insert: SledIns & {
          id?: string
          ld_id: string
          mentor_id?: string | null
          profil_id: string
          vloge?: E['vloga_ld'][]
        }
        Update: SledIns & {
          id?: string
          ld_id?: string
          mentor_id?: string | null
          profil_id?: string
          vloge?: E['vloga_ld'][]
        }
        Relationships: [
          {
            foreignKeyName: 'clanstvo_ld_id_fkey'
            columns: ['ld_id']
            isOneToOne: false
            referencedRelation: 'lovska_druzina'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'clanstvo_mentor_id_fkey'
            columns: ['mentor_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'clanstvo_profil_id_fkey'
            columns: ['profil_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
        ]
      }
      dogodek: {
        Row: Sled & {
          cas: string
          id: string
          lov_id: string
          opomba: string | null
          pogon_id: string | null
          polozaj: unknown
          spol: E['spol_divjadi'] | null
          starostni_razred: string | null
          tip: E['tip_dogodka']
          udelezba_id: string | null
          vrsta: string | null
        }
        Insert: SledIns & {
          cas?: string
          id?: string
          lov_id: string
          opomba?: string | null
          pogon_id?: string | null
          polozaj?: unknown
          spol?: E['spol_divjadi'] | null
          starostni_razred?: string | null
          tip?: E['tip_dogodka']
          udelezba_id?: string | null
          vrsta?: string | null
        }
        Update: SledIns & {
          cas?: string
          id?: string
          lov_id?: string
          opomba?: string | null
          pogon_id?: string | null
          polozaj?: unknown
          spol?: E['spol_divjadi'] | null
          starostni_razred?: string | null
          tip?: E['tip_dogodka']
          udelezba_id?: string | null
          vrsta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'dogodek_lov_id_fkey'
            columns: ['lov_id']
            isOneToOne: false
            referencedRelation: 'lov'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'dogodek_pogon_id_lov_id_fkey'
            columns: ['pogon_id', 'lov_id']
            isOneToOne: false
            referencedRelation: 'pogon'
            referencedColumns: ['id', 'lov_id']
          },
          {
            foreignKeyName: 'dogodek_udelezba_id_lov_id_fkey'
            columns: ['udelezba_id', 'lov_id']
            isOneToOne: false
            referencedRelation: 'udelezba'
            referencedColumns: ['id', 'lov_id']
          },
        ]
      }
      lov: {
        Row: Sled & {
          datum: string
          divji_prasic: boolean
          id: string
          kontrolni_seznam: Json
          ld_id: string
          lovisce_id: string
          max_mest: number | null
          namestnik_id: string | null
          naziv: string
          opomba: string | null
          pravila: string | null
          predloga_iz: string | null
          rok_prijave: string | null
          stanje: E['stanje_lova']
          vodja_id: string | null
          zbor_cas: string | null
          zbor_kraj: unknown
          zbor_opis: string | null
          zeton_gostje: string
          zeton_zbor: string
        }
        Insert: SledIns & {
          datum: string
          divji_prasic?: boolean
          id?: string
          kontrolni_seznam?: Json
          ld_id: string
          lovisce_id: string
          max_mest?: number | null
          namestnik_id?: string | null
          naziv: string
          opomba?: string | null
          pravila?: string | null
          predloga_iz?: string | null
          rok_prijave?: string | null
          stanje?: E['stanje_lova']
          vodja_id?: string | null
          zbor_cas?: string | null
          zbor_kraj?: unknown
          zbor_opis?: string | null
          zeton_gostje?: string
          zeton_zbor?: string
        }
        Update: SledIns & {
          datum?: string
          divji_prasic?: boolean
          id?: string
          kontrolni_seznam?: Json
          ld_id?: string
          lovisce_id?: string
          max_mest?: number | null
          namestnik_id?: string | null
          naziv?: string
          opomba?: string | null
          pravila?: string | null
          predloga_iz?: string | null
          rok_prijave?: string | null
          stanje?: E['stanje_lova']
          vodja_id?: string | null
          zbor_cas?: string | null
          zbor_kraj?: unknown
          zbor_opis?: string | null
          zeton_gostje?: string
          zeton_zbor?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lov_ld_id_fkey'
            columns: ['ld_id']
            isOneToOne: false
            referencedRelation: 'lovska_druzina'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lov_lovisce_id_ld_id_fkey'
            columns: ['lovisce_id', 'ld_id']
            isOneToOne: false
            referencedRelation: 'lovisce'
            referencedColumns: ['id', 'ld_id']
          },
          {
            foreignKeyName: 'lov_namestnik_id_fkey'
            columns: ['namestnik_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lov_predloga_iz_fkey'
            columns: ['predloga_iz']
            isOneToOne: false
            referencedRelation: 'lov'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lov_vodja_id_fkey'
            columns: ['vodja_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
        ]
      }
      lovisce: {
        Row: Sled & { id: string; ime: string; ld_id: string; meja: unknown }
        Insert: SledIns & { id?: string; ime: string; ld_id: string; meja?: unknown }
        Update: SledIns & { id?: string; ime?: string; ld_id?: string; meja?: unknown }
        Relationships: [
          {
            foreignKeyName: 'lovisce_ld_id_fkey'
            columns: ['ld_id']
            isOneToOne: false
            referencedRelation: 'lovska_druzina'
            referencedColumns: ['id']
          },
        ]
      }
      lovska_druzina: {
        Row: Sled & { id: string; ime: string; nastavitve: Json; sedez: string | null }
        Insert: SledIns & { id?: string; ime: string; nastavitve?: Json; sedez?: string | null }
        Update: SledIns & { id?: string; ime?: string; nastavitve?: Json; sedez?: string | null }
        Relationships: []
      }
      pes: {
        Row: Sled & {
          cip: string | null
          id: string
          ime: string
          krvosledec: boolean
          lastnik_id: string
          ld_id: string
          pasma: string | null
        }
        Insert: SledIns & {
          cip?: string | null
          id?: string
          ime: string
          krvosledec?: boolean
          lastnik_id: string
          ld_id: string
          pasma?: string | null
        }
        Update: SledIns & {
          cip?: string | null
          id?: string
          ime?: string
          krvosledec?: boolean
          lastnik_id?: string
          ld_id?: string
          pasma?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'pes_lastnik_id_fkey'
            columns: ['lastnik_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'pes_ld_id_fkey'
            columns: ['ld_id']
            isOneToOne: false
            referencedRelation: 'lovska_druzina'
            referencedColumns: ['id']
          },
        ]
      }
      pogon: {
        Row: Sled & {
          id: string
          ime: string | null
          konec: string | null
          lov_id: string
          obmocje: unknown
          pot_gonjacev: unknown
          razporeditev_objavljena: boolean
          smer_gonje: unknown
          zacetek: string | null
          zap_st: number
        }
        Insert: SledIns & {
          id?: string
          ime?: string | null
          konec?: string | null
          lov_id: string
          obmocje?: unknown
          pot_gonjacev?: unknown
          razporeditev_objavljena?: boolean
          smer_gonje?: unknown
          zacetek?: string | null
          zap_st: number
        }
        Update: SledIns & {
          id?: string
          ime?: string | null
          konec?: string | null
          lov_id?: string
          obmocje?: unknown
          pot_gonjacev?: unknown
          razporeditev_objavljena?: boolean
          smer_gonje?: unknown
          zacetek?: string | null
          zap_st?: number
        }
        Relationships: [
          {
            foreignKeyName: 'pogon_lov_id_fkey'
            columns: ['lov_id']
            isOneToOne: false
            referencedRelation: 'lov'
            referencedColumns: ['id']
          },
        ]
      }
      porocilo: {
        Row: Sled & {
          id: string
          lov_id: string
          opombe: string | null
          potrdil: string | null
          potrjeno_ob: string | null
        }
        Insert: SledIns & {
          id?: string
          lov_id: string
          opombe?: string | null
          potrdil?: string | null
          potrjeno_ob?: string | null
        }
        Update: SledIns & {
          id?: string
          lov_id?: string
          opombe?: string | null
          potrdil?: string | null
          potrjeno_ob?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'porocilo_lov_id_fkey'
            columns: ['lov_id']
            isOneToOne: true
            referencedRelation: 'lov'
            referencedColumns: ['id']
          },
        ]
      }
      povabilo_clan: {
        Row: Sled & {
          email: string | null
          id: string
          ld_id: string
          potece: string
          preklicano: boolean
          sprejel: string | null
          sprejeto: string | null
          vloge: E['vloga_ld'][]
          zeton: string
        }
        Insert: SledIns & {
          email?: string | null
          id?: string
          ld_id: string
          potece?: string
          preklicano?: boolean
          sprejel?: string | null
          sprejeto?: string | null
          vloge?: E['vloga_ld'][]
          zeton?: string
        }
        Update: SledIns & {
          email?: string | null
          id?: string
          ld_id?: string
          potece?: string
          preklicano?: boolean
          sprejel?: string | null
          sprejeto?: string | null
          vloge?: E['vloga_ld'][]
          zeton?: string
        }
        Relationships: [
          {
            foreignKeyName: 'povabilo_clan_ld_id_fkey'
            columns: ['ld_id']
            isOneToOne: false
            referencedRelation: 'lovska_druzina'
            referencedColumns: ['id']
          },
        ]
      }
      profil: {
        Row: Sled & { id: string; ime: string; je_gost: boolean; priimek: string; telefon: string | null }
        Insert: SledIns & {
          id: string
          ime?: string
          je_gost?: boolean
          priimek?: string
          telefon?: string | null
        }
        Update: SledIns & {
          id?: string
          ime?: string
          je_gost?: boolean
          priimek?: string
          telefon?: string | null
        }
        Relationships: []
      }
      razporeditev: {
        Row: Sled & {
          id: string
          iz_zreba: boolean
          nastavljac_id: string | null
          pot: unknown
          pogon_id: string
          stojisce_pogona_id: string | null
          udelezba_id: string
          vloga: E['vloga_lova']
        }
        Insert: SledIns & {
          id?: string
          iz_zreba?: boolean
          nastavljac_id?: string | null
          pot?: unknown
          pogon_id: string
          stojisce_pogona_id?: string | null
          udelezba_id: string
          vloga?: E['vloga_lova']
        }
        Update: SledIns & {
          id?: string
          iz_zreba?: boolean
          nastavljac_id?: string | null
          pot?: unknown
          pogon_id?: string
          stojisce_pogona_id?: string | null
          udelezba_id?: string
          vloga?: E['vloga_lova']
        }
        Relationships: [
          {
            foreignKeyName: 'razporeditev_nastavljac_id_fkey'
            columns: ['nastavljac_id']
            isOneToOne: false
            referencedRelation: 'udelezba'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'razporeditev_pogon_id_fkey'
            columns: ['pogon_id']
            isOneToOne: false
            referencedRelation: 'pogon'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'razporeditev_stojisce_pogona_id_pogon_id_fkey'
            columns: ['stojisce_pogona_id', 'pogon_id']
            isOneToOne: false
            referencedRelation: 'stojisce_pogona'
            referencedColumns: ['id', 'pogon_id']
          },
          {
            foreignKeyName: 'razporeditev_udelezba_id_fkey'
            columns: ['udelezba_id']
            isOneToOne: false
            referencedRelation: 'udelezba'
            referencedColumns: ['id']
          },
        ]
      }
      revir: {
        Row: Sled & { id: string; ime: string; lovisce_id: string; obmocje: unknown }
        Insert: SledIns & { id?: string; ime: string; lovisce_id: string; obmocje?: unknown }
        Update: SledIns & { id?: string; ime?: string; lovisce_id?: string; obmocje?: unknown }
        Relationships: [
          {
            foreignKeyName: 'revir_lovisce_id_fkey'
            columns: ['lovisce_id']
            isOneToOne: false
            referencedRelation: 'lovisce'
            referencedColumns: ['id']
          },
        ]
      }
      risba: {
        Row: Sled & {
          barva: string
          geom: unknown
          id: string
          ikona: string | null
          ime: string | null
          ld_id: string
          lov_id: string | null
          lovisce_id: string | null
          opomba: string | null
          tip: E['tip_risbe']
          vidnost: E['vidnost']
        }
        Insert: SledIns & {
          barva?: string
          geom: unknown
          id?: string
          ikona?: string | null
          ime?: string | null
          ld_id?: string
          lov_id?: string | null
          lovisce_id?: string | null
          opomba?: string | null
          tip: E['tip_risbe']
          vidnost?: E['vidnost']
        }
        Update: SledIns & {
          barva?: string
          geom?: unknown
          id?: string
          ikona?: string | null
          ime?: string | null
          ld_id?: string
          lov_id?: string | null
          lovisce_id?: string | null
          opomba?: string | null
          tip?: E['tip_risbe']
          vidnost?: E['vidnost']
        }
        Relationships: [
          {
            foreignKeyName: 'risba_lov_id_fkey'
            columns: ['lov_id']
            isOneToOne: false
            referencedRelation: 'lov'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'risba_lovisce_id_fkey'
            columns: ['lovisce_id']
            isOneToOne: false
            referencedRelation: 'lovisce'
            referencedColumns: ['id']
          },
        ]
      }
      stalna_tocka: {
        Row: Sled & {
          aktivna: boolean
          foto_pot: string | null
          id: string
          ime: string | null
          lovisce_id: string
          opomba: string | null
          polozaj: unknown
          stevilka: string | null
          tip: E['tip_tocke']
        }
        Insert: SledIns & {
          aktivna?: boolean
          foto_pot?: string | null
          id?: string
          ime?: string | null
          lovisce_id: string
          opomba?: string | null
          polozaj: unknown
          stevilka?: string | null
          tip?: E['tip_tocke']
        }
        Update: SledIns & {
          aktivna?: boolean
          foto_pot?: string | null
          id?: string
          ime?: string | null
          lovisce_id?: string
          opomba?: string | null
          polozaj?: unknown
          stevilka?: string | null
          tip?: E['tip_tocke']
        }
        Relationships: [
          {
            foreignKeyName: 'stalna_tocka_lovisce_id_fkey'
            columns: ['lovisce_id']
            isOneToOne: false
            referencedRelation: 'lovisce'
            referencedColumns: ['id']
          },
        ]
      }
      stojisce_pogona: {
        Row: Sled & {
          id: string
          oznaka: string
          pogon_id: string
          polozaj: unknown
          stalna_tocka_id: string | null
          zaklenjeno_za: string | null
          zaporedje: number
        }
        Insert: SledIns & {
          id?: string
          oznaka: string
          pogon_id: string
          polozaj: unknown
          stalna_tocka_id?: string | null
          zaklenjeno_za?: string | null
          zaporedje?: number
        }
        Update: SledIns & {
          id?: string
          oznaka?: string
          pogon_id?: string
          polozaj?: unknown
          stalna_tocka_id?: string | null
          zaklenjeno_za?: string | null
          zaporedje?: number
        }
        Relationships: [
          {
            foreignKeyName: 'stojisce_pogona_pogon_id_fkey'
            columns: ['pogon_id']
            isOneToOne: false
            referencedRelation: 'pogon'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stojisce_pogona_stalna_tocka_id_fkey'
            columns: ['stalna_tocka_id']
            isOneToOne: false
            referencedRelation: 'stalna_tocka'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stojisce_pogona_zaklenjeno_za_fkey'
            columns: ['zaklenjeno_za']
            isOneToOne: false
            referencedRelation: 'udelezba'
            referencedColumns: ['id']
          },
        ]
      }
      udelezba: {
        Row: Sled & {
          dodatne_naloge: E['naloga_lova'][]
          gost_ime: string | null
          gost_telefon: string | null
          gostitelj_id: string | null
          id: string
          je_gost: boolean | null
          lov_id: string
          mentor_udelezba_id: string | null
          odgovor: E['odgovor_vabila']
          odgovorjeno_ob: string | null
          opomba: string | null
          pravila_potrjena_ob: string | null
          prisoten_ob: string | null
          profil_id: string | null
          zelena_vloga: E['vloga_lova'] | null
          vloga_potrjena: boolean
          zeton_prevzema: string | null
        }
        Insert: SledIns & {
          dodatne_naloge?: E['naloga_lova'][]
          gost_ime?: string | null
          gost_telefon?: string | null
          gostitelj_id?: string | null
          id?: string
          je_gost?: never
          lov_id: string
          mentor_udelezba_id?: string | null
          odgovor?: E['odgovor_vabila']
          odgovorjeno_ob?: string | null
          opomba?: string | null
          pravila_potrjena_ob?: string | null
          prisoten_ob?: string | null
          profil_id?: string | null
          zelena_vloga?: E['vloga_lova'] | null
          vloga_potrjena?: boolean
          zeton_prevzema?: string | null
        }
        Update: SledIns & {
          dodatne_naloge?: E['naloga_lova'][]
          gost_ime?: string | null
          gost_telefon?: string | null
          gostitelj_id?: string | null
          id?: string
          je_gost?: never
          lov_id?: string
          mentor_udelezba_id?: string | null
          odgovor?: E['odgovor_vabila']
          odgovorjeno_ob?: string | null
          opomba?: string | null
          pravila_potrjena_ob?: string | null
          prisoten_ob?: string | null
          profil_id?: string | null
          zelena_vloga?: E['vloga_lova'] | null
          vloga_potrjena?: boolean
          zeton_prevzema?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'udelezba_gostitelj_id_fkey'
            columns: ['gostitelj_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'udelezba_lov_id_fkey'
            columns: ['lov_id']
            isOneToOne: false
            referencedRelation: 'lov'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'udelezba_profil_id_fkey'
            columns: ['profil_id']
            isOneToOne: false
            referencedRelation: 'profil'
            referencedColumns: ['id']
          },
        ]
      }
      udelezba_pes: {
        Row: Sled & { id: string; ime_psa: string | null; pes_id: string | null; udelezba_id: string }
        Insert: SledIns & {
          id?: string
          ime_psa?: string | null
          pes_id?: string | null
          udelezba_id: string
        }
        Update: SledIns & {
          id?: string
          ime_psa?: string | null
          pes_id?: string | null
          udelezba_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'udelezba_pes_pes_id_fkey'
            columns: ['pes_id']
            isOneToOne: false
            referencedRelation: 'pes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'udelezba_pes_udelezba_id_fkey'
            columns: ['udelezba_id']
            isOneToOne: false
            referencedRelation: 'udelezba'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      dodaj_gosta: {
        Args: { p_ime: string; p_lov: string; p_telefon?: string; p_vloga?: E['vloga_lova'] }
        Returns: string
      }
      izvedi_zreb: { Args: { p_pogon: string }; Returns: Json }
      kopiraj_lov: { Args: { p_datum: string; p_lov: string; p_naziv?: string }; Returns: string }
      lov_po_zetonu: {
        Args: { p_zeton: string }
        Returns: {
          datum: string
          ld_ime: string
          lov_id: string
          naziv: string
          odprt: boolean
          vrsta: string
          zbor_cas: string
        }[]
      }
      odgovori_na_vabilo: {
        Args: {
          p_lov: string
          p_odgovor: E['odgovor_vabila']
          p_opomba?: string
          p_psi?: string[]
          p_vloga?: E['vloga_lova']
        }
        Returns: Database['public']['Tables']['udelezba']['Row']
      }
      paket_lova: { Args: { p_lov: string }; Returns: Json }
      potrdi_porocilo: { Args: { p_lov: string; p_opombe?: string }; Returns: string }
      potrdi_pravila: { Args: { p_lov: string }; Returns: string }
      zamenjaj_zeton_gostje: { Args: { p_lov: string }; Returns: string }
      zetoni_lova: { Args: { p_lov: string }; Returns: { zeton_gostje: string; zeton_zbor: string }[] }
      povabilo_info: {
        Args: { p_zeton: string }
        Returns: { ld_ime: string; veljavno: boolean; vloge: E['vloga_ld'][] }[]
      }
      prevzemi_udelezbo: { Args: { p_zeton: string }; Returns: string }
      pridruzi_se_lovu: {
        Args: { p_ime: string; p_telefon?: string; p_vloga?: E['vloga_lova']; p_zeton: string }
        Returns: string
      }
      prijavi_prisotnost: { Args: { p_zeton_zbor: string }; Returns: string }
      sprejmi_povabilo: { Args: { p_zeton: string }; Returns: string }
      ustvari_ld: { Args: { p_ime: string; p_sedez?: string }; Returns: string }
    }
    Enums: {
      naloga_lova: 'namestnik' | 'vodja_gonje' | 'nastavljac' | 'prva_pomoc' | 'odvoz' | 'krvosledec'
      odgovor_vabila: 'vabljen' | 'pridem' | 'morda' | 'ne_pridem'
      spol_divjadi: 'm' | 'z' | 'neznano'
      stanje_lova: 'osnutek' | 'objavljen' | 'v_teku' | 'koncan' | 'odpovedan'
      tip_dogodka: 'odstrel' | 'strel' | 'obstreljena' | 'opazanje' | 'sos'
      tip_risbe: 'tocka' | 'crta' | 'poligon' | 'besedilo'
      tip_tocke: 'stojisce' | 'preza' | 'zbiralisce' | 'parkirisce' | 'krmisce' | 'mejnik' | 'drugo'
      vidnost: 'vsi' | 'vodstvo' | 'jaz'
      vloga_ld: 'skrbnik' | 'gospodar' | 'vodja_lova' | 'clan' | 'pripravnik'
      vloga_lova: 'strelec' | 'gonjac' | 'gonjac_z_orozjem' | 'vodnik_psa'
    }
    CompositeTypes: { [_ in never]: never }
  }
}

type Javno = Database['public']
export type Tables<T extends keyof Javno['Tables']> = Javno['Tables'][T]['Row']
export type TablesInsert<T extends keyof Javno['Tables']> = Javno['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof Javno['Tables']> = Javno['Tables'][T]['Update']
export type Enums<T extends keyof Javno['Enums']> = Javno['Enums'][T]
