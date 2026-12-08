-- Faza 1, korak 6: vsak gonjač (in vodnik psa) ima v pogonu svojo pot, kod hodi.
-- Pot je del razporeditve (pogon + udeleženec), zato jo vidi le, kdor vidi razporeditev (RLS),
-- in pride v paket lova za delo brez signala.

alter table public.razporeditev
  add column pot extensions.geometry(LineString, 4326);

alter table public.razporeditev
  add constraint razporeditev_pot_le_za_gonjo check (pot is null or vloga <> 'strelec');

create index razporeditev_pot_idx on public.razporeditev using gist (pot);

comment on column public.razporeditev.pot is 'Pot gonjača ali vodnika psa v tem pogonu (od začetka do konca gonje).';
