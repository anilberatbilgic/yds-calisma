-- YDS Çalışma: başlangıç şeması.
-- Dosya modelini birebir taşır: her satır bir dosya (yol → JSON).
-- icerik: GitHub'daki gizli depodan GitHub işiyle gelir (uygulama yazamaz).
-- sonuc: uygulamanın yazdıkları; her kullanıcı yalnızca kendi satırlarını yazar.

create table public.profil (
  id uuid primary key references auth.users (id) on delete cascade,
  rol text not null check (rol in ('ogrenci', 'yonetici')),
  ad text not null
);

create table public.icerik (
  yol text primary key check (yol like 'icerik/%.json'),
  veri jsonb not null,
  surum text generated always as (md5(veri::text)) stored,
  guncellendi timestamptz not null default now()
);

create table public.sonuc (
  kullanici uuid not null default auth.uid() references auth.users (id) on delete cascade,
  yol text not null check (yol like 'sonuclar/%.json'),
  veri jsonb not null,
  surum text generated always as (md5(veri::text)) stored,
  guncellendi timestamptz not null default now(),
  primary key (kullanici, yol)
);

-- Güncellenme zamanı her yazımda sunucuda atanır.
create function public.guncellendi_ata() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.guncellendi := now();
  return new;
end;
$$;
create trigger icerik_guncellendi before update on public.icerik for each row execute function public.guncellendi_ata();
create trigger sonuc_guncellendi before update on public.sonuc for each row execute function public.guncellendi_ata();

-- Kural yardımcıları: profil tablosunu kuralların içinden okuyabilmek için security definer.
create function public.profil_var() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()));
$$;
create function public.yonetici_mi() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()) and rol = 'yonetici');
$$;
revoke execute on function public.profil_var() from public, anon;
revoke execute on function public.yonetici_mi() from public, anon;
grant execute on function public.profil_var() to authenticated;
grant execute on function public.yonetici_mi() to authenticated;

alter table public.profil enable row level security;
alter table public.icerik enable row level security;
alter table public.sonuc enable row level security;

-- Giriş yapmamış ziyaretçi hiçbir tabloya dokunamaz.
revoke all on public.profil, public.icerik, public.sonuc from anon;
-- Giriş yapmış kullanıcı: profil ve içerik yalnızca okunur; sonuç okunur, eklenir, güncellenir (silinmez).
revoke all on public.profil, public.icerik, public.sonuc from authenticated;
grant select on public.profil, public.icerik to authenticated;
grant select, insert, update on public.sonuc to authenticated;

create policy profil_oku on public.profil for select to authenticated
  using (id = (select auth.uid()) or (select public.yonetici_mi()));

create policy icerik_oku on public.icerik for select to authenticated
  using ((select public.profil_var()));

create policy sonuc_oku on public.sonuc for select to authenticated
  using (kullanici = (select auth.uid()) or (select public.yonetici_mi()));
create policy sonuc_ekle on public.sonuc for insert to authenticated
  with check (kullanici = (select auth.uid()) and (select public.profil_var()));
create policy sonuc_guncelle on public.sonuc for update to authenticated
  using (kullanici = (select auth.uid()))
  with check (kullanici = (select auth.uid()) and (select public.profil_var()));
