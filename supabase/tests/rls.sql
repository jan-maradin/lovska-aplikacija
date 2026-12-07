-- Testi pravil RLS in RPC za fazo 1.
-- Zagon: celoten blok pošlji kot eno poizvedbo (npr. execute_sql ali psql).
-- Blok na koncu VEDNO sproži izjemo, zato se vse povrne; sporočilo izjeme je povzetek:
--   "RLS: <ok> ok, 0 napak" pomeni uspeh, sicer so naštete napake.
-- Vsak negativni preizkus ima pozitivno kontrolo na istih podatkih, da prazen rezultat ni tiho zelen.
-- Blok začasno vstavi testne uporabnike v auth.users, zato ga strežnik MCP izvede šele po potrditvi
-- uporabnika (SQL editor v Supabase ga izvede brez vprašanja). Isti scenariji tečejo tudi prek API
-- v app/tests/rls.integration.test.ts.

do $test$
declare
  v_ok integer := 0;
  v_napake text[] := '{}';
  n integer;
  v_uid uuid;
  -- uporabniki
  u_skrbnik uuid := gen_random_uuid();
  u_gospodar uuid := gen_random_uuid();
  u_clan uuid := gen_random_uuid();
  u_vodja uuid := gen_random_uuid();
  u_tujec uuid := gen_random_uuid();
  u_gost uuid := gen_random_uuid();
  u_potekel uuid := gen_random_uuid();
  -- podatki
  v_ld uuid;
  v_ld_tuja uuid;
  v_lovisce uuid;
  v_lov uuid;
  v_lov_star uuid;
  v_pogon uuid;
  v_st1 uuid;
  v_ud_clan uuid;
  v_ud_gost uuid;
  v_zeton text;
  v_rez jsonb;
  v_risba_jaz uuid;
begin
  -- -------------------------------------------------------------------------
  -- Priprava (kot postgres): uporabniki v auth.users; profil nastane s sprožilcem
  -- -------------------------------------------------------------------------
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, is_anonymous)
  values
    (u_skrbnik, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-skrbnik@lov.test', '{"ime":"Stane","priimek":"Skrbnik"}', false),
    (u_gospodar, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-gospodar@lov.test', '{"ime":"Gorazd","priimek":"Gospodar"}', false),
    (u_clan, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-clan@lov.test', '{"ime":"Cene","priimek":"Clan","telefon":"041000000"}', false),
    (u_vodja, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-vodja@lov.test', '{"ime":"Vid","priimek":"Vodja"}', false),
    (u_tujec, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-tujec@lov.test', '{"ime":"Tone","priimek":"Tujec"}', false),
    (u_gost, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, '{}', true),
    (u_potekel, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, '{}', true);

  select count(*) into n from public.profil where id in (u_skrbnik, u_gost);
  if n = 2 then v_ok := v_ok + 1; else v_napake := v_napake || 'profil ni nastal ob registraciji'; end if;
  if (select je_gost from public.profil where id = u_gost) then v_ok := v_ok + 1;
  else v_napake := v_napake || 'anonimni profil ni označen kot gost'; end if;

  -- -------------------------------------------------------------------------
  -- 1. Skrbnik ustvari LD (RPC); anonimni gost ne sme
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_skrbnik, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  set local role authenticated;
  v_ld := public.ustvari_ld('LD Test');
  select count(*) into n from public.lovska_druzina where id = v_ld;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '1: skrbnik ne vidi svoje LD'; end if;
  select count(*) into n from public.clanstvo where ld_id = v_ld and 'skrbnik' = any (vloge);
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '1: ustvarjalec ni skrbnik'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_gost, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  set local role authenticated;
  begin
    perform public.ustvari_ld('LD Gost');
    v_napake := v_napake || '1: anonimni gost je ustvaril LD';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  -- člani (kot postgres)
  insert into public.clanstvo (ld_id, profil_id, vloge) values
    (v_ld, u_gospodar, '{gospodar,clan}'),
    (v_ld, u_clan, '{clan}'),
    (v_ld, u_vodja, '{vodja_lova,clan}');
  insert into public.lovska_druzina (ime) values ('LD Tuja') returning id into v_ld_tuja;
  insert into public.clanstvo (ld_id, profil_id, vloge) values (v_ld_tuja, u_tujec, '{skrbnik,clan}');

  -- -------------------------------------------------------------------------
  -- 2. Ne-član ne vidi LD; član jo vidi
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_tujec, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.lovska_druzina where id = v_ld;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '2: tujec vidi LD'; end if;
  select count(*) into n from public.profil where id = u_clan;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '2: tujec vidi profil člana'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.lovska_druzina where id = v_ld;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '2: član ne vidi LD'; end if;
  select count(*) into n from public.profil where id = u_vodja;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '2: član ne vidi profila drugega člana'; end if;

  -- -------------------------------------------------------------------------
  -- 3. Član ne more spremeniti svoje vloge ali dodajati članov; skrbnik lahko
  -- -------------------------------------------------------------------------
  update public.clanstvo set vloge = '{skrbnik,clan}' where ld_id = v_ld and profil_id = u_clan;
  get diagnostics n = row_count;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '3: član si je spremenil vlogo'; end if;
  begin
    insert into public.clanstvo (ld_id, profil_id) values (v_ld, u_tujec);
    v_napake := v_napake || '3: član je dodal člana';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  begin
    perform public.izvedi_zreb(gen_random_uuid());
    v_napake := v_napake || '3: žreb za neobstoječ pogon ni javil napake';
  exception when sqlstate 'P0002' then v_ok := v_ok + 1;
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_skrbnik, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.clanstvo set vloge = '{clan,pripravnik}' where ld_id = v_ld and profil_id = u_clan;
  get diagnostics n = row_count;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '3: skrbnik ne more urejati vlog'; end if;
  -- zadnji skrbnik ne more oditi
  begin
    set constraints all immediate;
    delete from public.clanstvo where ld_id = v_ld and profil_id = u_skrbnik;
    v_napake := v_napake || '3: LD je ostala brez skrbnika';
  exception when check_violation then v_ok := v_ok + 1;
  end;
  set constraints all deferred;
  reset role;

  -- -------------------------------------------------------------------------
  -- 4. Lovišče: piše samo vodstvo LD; člani berejo, tujci ne
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.lovisce (ld_id, ime) values (v_ld, 'Ne sme');
    v_napake := v_napake || '4: član je ustvaril lovišče';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_gospodar, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.lovisce (ld_id, ime, meja) values (v_ld, 'Lovišče Test',
    'SRID=4326;MULTIPOLYGON(((14.33 45.87,14.36 45.87,14.36 45.89,14.33 45.89,14.33 45.87)))')
    returning id into v_lovisce;
  insert into public.stalna_tocka (lovisce_id, tip, stevilka, polozaj) values
    (v_lovisce, 'stojisce', '1', 'SRID=4326;POINT(14.3472 45.8777)'),
    (v_lovisce, 'stojisce', '2', 'SRID=4326;POINT(14.3463 45.8785)'),
    (v_lovisce, 'stojisce', '3', 'SRID=4326;POINT(14.3450 45.8790)');
  if v_lovisce is not null then v_ok := v_ok + 1; else v_napake := v_napake || '4: gospodar ne more ustvariti lovišča'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.stalna_tocka where lovisce_id = v_lovisce;
  if n = 3 then v_ok := v_ok + 1; else v_napake := v_napake || '4: član ne vidi stalnih točk (' || n || ')'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u_tujec, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.stalna_tocka where lovisce_id = v_lovisce;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '4: tujec vidi stalne točke'; end if;
  reset role;

  -- -------------------------------------------------------------------------
  -- 5. Lov: vodja lova ga ustvari zase; ne za drugega; član ne
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.lov (ld_id, lovisce_id, naziv, datum, vodja_id) values (v_ld, v_lovisce, 'Ne sme', current_date, u_clan);
    v_napake := v_napake || '5: član je ustvaril lov';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_vodja, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.lov (ld_id, lovisce_id, naziv, datum, vodja_id) values (v_ld, v_lovisce, 'Za drugega', current_date, u_gospodar);
    v_napake := v_napake || '5: vodja je ustvaril lov za drugega vodjo';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  insert into public.lov (ld_id, lovisce_id, naziv, datum, vodja_id, pravila)
    values (v_ld, v_lovisce, 'Skupni lov', current_date, u_vodja, 'Streljamo samo divjega prašiča.')
    returning id, zeton_gostje into v_lov, v_zeton;
  if v_lov is not null then v_ok := v_ok + 1; else v_napake := v_napake || '5: vodja ne more ustvariti lova'; end if;

  -- vabilo članu, pogon, stojišča
  insert into public.udelezba (lov_id, profil_id) values (v_lov, u_clan) returning id into v_ud_clan;
  insert into public.udelezba (lov_id, profil_id, odgovor, zelena_vloga) values (v_lov, u_vodja, 'pridem', 'strelec');
  insert into public.pogon (lov_id, zap_st, ime) values (v_lov, 1, 'Pogon 1') returning id into v_pogon;
  insert into public.stojisce_pogona (pogon_id, stalna_tocka_id, oznaka, polozaj)
    select v_pogon, t.id, t.stevilka, t.polozaj from public.stalna_tocka t where t.lovisce_id = v_lovisce;
  select id into v_st1 from public.stojisce_pogona where pogon_id = v_pogon and oznaka = '1';
  reset role;

  -- gospodar (vodstvo LD) vidi lov, tujec ne
  perform set_config('request.jwt.claims', json_build_object('sub', u_gospodar, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.lov where id = v_lov;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '5: gospodar ne vidi lova'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u_tujec, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.lov where id = v_lov;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '5: tujec vidi lov'; end if;
  reset role;

  -- -------------------------------------------------------------------------
  -- 6. Vabljeni član: vidi lov in pogon, odgovarja samo prek RPC, ne ureja pogonov
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.pogon where lov_id = v_lov;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '6: vabljeni član ne vidi pogona'; end if;
  update public.udelezba set dodatne_naloge = '{vodja_gonje}', prisoten_ob = now() where id = v_ud_clan;
  get diagnostics n = row_count;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '6: član je neposredno spremenil svojo udeležbo'; end if;
  begin
    insert into public.pogon (lov_id, zap_st) values (v_lov, 9);
    v_napake := v_napake || '6: član je dodal pogon';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  begin
    perform public.odgovori_na_vabilo(v_lov, 'pridem', 'strelec');
    v_napake := v_napake || '6: prijava na osnutek lova je uspela';
  exception when check_violation then v_ok := v_ok + 1;
  end;
  reset role;

  update public.lov set stanje = 'objavljen' where id = v_lov;

  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.odgovori_na_vabilo(v_lov, 'pridem', 'strelec');
  select count(*) into n from public.udelezba where id = v_ud_clan and odgovor = 'pridem';
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '6: odgovor prek RPC ni zapisan'; end if;
  perform public.potrdi_pravila(v_lov);
  select count(*) into n from public.udelezba where id = v_ud_clan and pravila_potrjena_ob is not null;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '6: potrditev pravil ni zapisana'; end if;
  -- pes: lasten da, tuj ne
  insert into public.pes (ld_id, lastnik_id, ime) values (v_ld, u_clan, 'Aron');
  v_ok := v_ok + 1;
  begin
    insert into public.pes (ld_id, lastnik_id, ime) values (v_ld, u_vodja, 'Tuj pes');
    v_napake := v_napake || '6: član je dodal psa drugemu članu';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  -- -------------------------------------------------------------------------
  -- 7. Gost (anonimen) se pridruži s povezavo; vidi lov; tuji lov ne
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_gost, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  set local role authenticated;
  select count(*) into n from public.lov where id = v_lov;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '7: gost vidi lov pred pridružitvijo'; end if;
  v_ud_gost := public.pridruzi_se_lovu(v_zeton, 'Gašper Gost', '031111111', 'gonjac');
  select count(*) into n from public.lov where id = v_lov;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '7: gost po pridružitvi ne vidi lova'; end if;
  select count(*) into n from public.stalna_tocka where lovisce_id = v_lovisce;
  if n = 3 then v_ok := v_ok + 1; else v_napake := v_napake || '7: gost ne vidi stojišč lovišča'; end if;
  begin
    perform public.pridruzi_se_lovu('napacen-zeton', 'Gašper Gost');
    v_napake := v_napake || '7: napačen žeton je uspel';
  exception when sqlstate 'P0002' then v_ok := v_ok + 1;
  end;
  reset role;

  -- -------------------------------------------------------------------------
  -- 8. Potekel gost: lov pred tremi dnevi
  -- -------------------------------------------------------------------------
  insert into public.lov (ld_id, lovisce_id, naziv, datum, vodja_id, stanje)
    values (v_ld, v_lovisce, 'Star lov', current_date - 3, u_vodja, 'objavljen') returning id into v_lov_star;
  insert into public.udelezba (lov_id, profil_id, gost_ime, odgovor) values (v_lov_star, u_potekel, 'Stari Gost', 'pridem');

  perform set_config('request.jwt.claims', json_build_object('sub', u_potekel, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  set local role authenticated;
  select count(*) into n from public.lov where id = v_lov_star;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '8: potekel gost še vidi lov'; end if;
  select count(*) into n from public.udelezba where lov_id = v_lov_star and profil_id = u_potekel;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '8: potekel gost ne vidi niti svoje udeležbe'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', u_vodja, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.lov where id = v_lov_star;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '8: vodja ne vidi starega lova'; end if;
  reset role;

  -- -------------------------------------------------------------------------
  -- 9. Žreb in skrita razporeditev do objave
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.izvedi_zreb(v_pogon);
    v_napake := v_napake || '9: član je izvedel žreb';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_vodja, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.stojisce_pogona set zaklenjeno_za = v_ud_clan where id = v_st1;
  v_rez := public.izvedi_zreb(v_pogon);
  if (v_rez ->> 'dodeljenih')::int = 2 then v_ok := v_ok + 1;
  else v_napake := v_napake || ('9: žreb je dodelil ' || coalesce(v_rez::text, 'null')); end if;
  select count(*) into n from public.razporeditev where pogon_id = v_pogon and udelezba_id = v_ud_clan and stojisce_pogona_id = v_st1;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '9: zaklenjeno stojišče ni upoštevano'; end if;
  select count(*) into n from public.razporeditev where pogon_id = v_pogon and udelezba_id = v_ud_gost;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '9: gonjač je dobil stojišče'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.razporeditev where pogon_id = v_pogon;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '9: član vidi neobjavljeno razporeditev'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_vodja, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.pogon set razporeditev_objavljena = true where id = v_pogon;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.razporeditev where pogon_id = v_pogon;
  if n = 2 then v_ok := v_ok + 1; else v_napake := v_napake || '9: član ne vidi objavljene razporeditve (' || n || ')'; end if;
  v_rez := public.paket_lova(v_lov);
  if jsonb_array_length(v_rez -> 'pogoni' -> 0 -> 'stojisca') = 3 and (v_rez -> 'lov' ->> 'zeton_gostje') is null
  then v_ok := v_ok + 1; else v_napake := v_napake || '9: paket lova je nepopoln ali razkrije žeton'; end if;

  -- -------------------------------------------------------------------------
  -- 10. Vidnost risb
  -- -------------------------------------------------------------------------
  insert into public.risba (lov_id, tip, geom, vidnost, ime) values
    (v_lov, 'tocka', 'SRID=4326;POINT(14.347 45.878)', 'jaz', 'Moja') returning id into v_risba_jaz;
  insert into public.risba (lov_id, tip, geom, vidnost, ime) values
    (v_lov, 'tocka', 'SRID=4326;POINT(14.347 45.879)', 'vodstvo', 'Za vodstvo'),
    (v_lov, 'tocka', 'SRID=4326;POINT(14.347 45.880)', 'vsi', 'Za vse');
  select count(*) into n from public.risba where lov_id = v_lov;
  if n = 3 then v_ok := v_ok + 1; else v_napake := v_napake || '10: avtor ne vidi svojih risb'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_vodja, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.risba where lov_id = v_lov;
  if n = 2 then v_ok := v_ok + 1; else v_napake := v_napake || '10: vodja vidi ' || n || ' risb (pričakovano 2)'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_gost, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  set local role authenticated;
  select count(*) into n from public.risba where lov_id = v_lov;
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '10: gost vidi ' || n || ' risb (pričakovano 1)'; end if;
  update public.risba set ime = 'Vdor' where id = v_risba_jaz;
  get diagnostics n = row_count;
  if n = 0 then v_ok := v_ok + 1; else v_napake := v_napake || '10: gost je spremenil tujo risbo'; end if;
  reset role;

  -- -------------------------------------------------------------------------
  -- 11. Odstrel: zase da, v imenu drugega ne
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.dogodek (lov_id, pogon_id, tip, vrsta, spol, udelezba_id)
    values (v_lov, v_pogon, 'odstrel', 'divji prašič', 'm', v_ud_clan);
  v_ok := v_ok + 1;
  begin
    insert into public.dogodek (lov_id, tip, vrsta, udelezba_id) values (v_lov, 'odstrel', 'srna', v_ud_gost);
    v_napake := v_napake || '11: član je vpisal odstrel v imenu drugega';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  -- -------------------------------------------------------------------------
  -- 12. Zaklep po potrditvi poročila
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', u_clan, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.potrdi_porocilo(v_lov);
    v_napake := v_napake || '12: član je potrdil poročilo';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_vodja, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.potrdi_porocilo(v_lov, 'Brez posebnosti.');
  select count(*) into n from public.lov where id = v_lov and stanje = 'koncan';
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '12: lov po potrditvi ni končan'; end if;
  begin
    insert into public.dogodek (lov_id, tip, vrsta) values (v_lov, 'odstrel', 'srna');
    v_napake := v_napake || '12: vpis odstrela po zaklepu je uspel';
  exception when check_violation then v_ok := v_ok + 1;
  end;
  begin
    update public.udelezba set prisoten_ob = now() where id = v_ud_clan;
    v_napake := v_napake || '12: sprememba udeležbe po zaklepu je uspela';
  exception when check_violation then v_ok := v_ok + 1;
  end;
  begin
    update public.porocilo set opombe = 'popravek' where lov_id = v_lov;
    v_napake := v_napake || '12: sprememba potrjenega poročila je uspela';
  exception when check_violation then v_ok := v_ok + 1;
  end;
  reset role;

  -- -------------------------------------------------------------------------
  -- 13. Neprijavljen obiskovalec (anon): tabele ne, podatki za povezavo da
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  begin
    select count(*) into n from public.lov;
    v_napake := v_napake || '13: anon bere tabelo lov';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  select count(*) into n from public.lov_po_zetonu(v_zeton);
  if n = 1 then v_ok := v_ok + 1; else v_napake := v_napake || '13: anon ne dobi podatkov lova po žetonu'; end if;
  begin
    perform public.izvedi_zreb(v_pogon);
    v_napake := v_napake || '13: anon je klical žreb';
  exception when insufficient_privilege then v_ok := v_ok + 1;
  end;
  reset role;

  raise exception 'RLS: % ok, % napak: %', v_ok, cardinality(v_napake), array_to_string(v_napake, ' | ');
end;
$test$;
