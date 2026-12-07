-- Kural yardımcıları API'ye açık "public" şemasından çıkarılır; yalnızca kuralların içinden çağrılır.
create schema yardimci;
revoke all on schema yardimci from public, anon;
grant usage on schema yardimci to authenticated;

create function yardimci.profil_var() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()));
$$;
create function yardimci.yonetici_mi() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()) and rol = 'yonetici');
$$;
revoke execute on function yardimci.profil_var() from public, anon;
revoke execute on function yardimci.yonetici_mi() from public, anon;
grant execute on function yardimci.profil_var() to authenticated;
grant execute on function yardimci.yonetici_mi() to authenticated;

alter policy profil_oku on public.profil using (id = (select auth.uid()) or (select yardimci.yonetici_mi()));
alter policy icerik_oku on public.icerik using ((select yardimci.profil_var()));
alter policy sonuc_oku on public.sonuc using (kullanici = (select auth.uid()) or (select yardimci.yonetici_mi()));
alter policy sonuc_ekle on public.sonuc with check (kullanici = (select auth.uid()) and (select yardimci.profil_var()));
alter policy sonuc_guncelle on public.sonuc using (kullanici = (select auth.uid()))
  with check (kullanici = (select auth.uid()) and (select yardimci.profil_var()));

drop function public.profil_var();
drop function public.yonetici_mi();
