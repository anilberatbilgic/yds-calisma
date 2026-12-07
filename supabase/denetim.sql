-- Rol denetimi. Her şeyi tek bir işlemde yapar ve sonunda bilerek hata vererek geri alır;
-- sonuç, hata mesajında "DENETIM: ..." satırı olarak döner. Veritabanında iz bırakmaz.
do $$
declare
  u_ogr uuid := gen_random_uuid();
  u_yon uuid := gen_random_uuid();
  u_yok uuid := gen_random_uuid();
  n int;
  sonuc text := '';
begin
  insert into auth.users (id, email) values (u_ogr, 'ogr@denetim.test'), (u_yon, 'yon@denetim.test'), (u_yok, 'yok@denetim.test');
  insert into public.profil (id, rol, ad) values (u_ogr, 'ogrenci', 'Öğrenci'), (u_yon, 'yonetici', 'Yönetici');
  insert into public.icerik (yol, veri) values ('icerik/ayar.json', '{"a":1}');

  -- anon: hiçbir tabloya erişemez
  execute 'set local role anon';
  begin
    execute 'select count(*) from public.icerik' into n;
    sonuc := sonuc || 'anon_icerik=' || n || ';';
  exception when insufficient_privilege then
    sonuc := sonuc || 'anon_icerik=red;';
  end;
  execute 'reset role';

  -- profilsiz hesap: içerik görmez, sonuç yazamaz
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', u_yok, 'role', 'authenticated')::text, true);
  select count(*) into n from public.icerik;
  sonuc := sonuc || 'yok_icerik=' || n || ';';
  begin
    insert into public.sonuc (yol, veri) values ('sonuclar/x.json', '{}');
    sonuc := sonuc || 'yok_yaz=kabul;';
  exception when insufficient_privilege then
    sonuc := sonuc || 'yok_yaz=red;';
  end;

  -- öğrenci
  perform set_config('request.jwt.claims', json_build_object('sub', u_ogr, 'role', 'authenticated')::text, true);
  select count(*) into n from public.icerik;
  sonuc := sonuc || 'ogr_icerik=' || n || ';';
  insert into public.sonuc (yol, veri) values ('sonuclar/gunler/2026-12-15.json', '{"tamamlanan":["g1"]}');
  update public.sonuc set veri = '{"tamamlanan":["g1","g2"]}' where yol = 'sonuclar/gunler/2026-12-15.json';
  get diagnostics n = row_count;
  sonuc := sonuc || 'ogr_guncelle=' || n || ';';
  begin
    insert into public.sonuc (kullanici, yol, veri) values (u_yon, 'sonuclar/baska.json', '{}');
    sonuc := sonuc || 'ogr_baskasi_adina=kabul;';
  exception when insufficient_privilege then
    sonuc := sonuc || 'ogr_baskasi_adina=red;';
  end;
  begin
    delete from public.sonuc;
    sonuc := sonuc || 'ogr_sil=kabul;';
  exception when insufficient_privilege then
    sonuc := sonuc || 'ogr_sil=red;';
  end;
  begin
    insert into public.icerik (yol, veri) values ('icerik/x.json', '{}');
    sonuc := sonuc || 'ogr_icerik_yaz=kabul;';
  exception when insufficient_privilege then
    sonuc := sonuc || 'ogr_icerik_yaz=red;';
  end;
  select count(*) into n from public.profil;
  sonuc := sonuc || 'ogr_profil=' || n || ';';

  -- yönetici: öğrencinin sonucunu görür, değiştiremez
  perform set_config('request.jwt.claims', json_build_object('sub', u_yon, 'role', 'authenticated')::text, true);
  select count(*) into n from public.sonuc;
  sonuc := sonuc || 'yon_sonuc=' || n || ';';
  update public.sonuc set veri = '{}' where kullanici = u_ogr;
  get diagnostics n = row_count;
  sonuc := sonuc || 'yon_guncelle=' || n || ';';
  select count(*) into n from public.profil;
  sonuc := sonuc || 'yon_profil=' || n || ';';
  execute 'reset role';

  raise exception 'DENETIM: %', sonuc;
end;
$$;
-- Beklenen:
-- DENETIM: anon_icerik=red;yok_icerik=0;yok_yaz=red;ogr_icerik=1;ogr_guncelle=1;ogr_baskasi_adina=red;ogr_sil=red;ogr_icerik_yaz=red;ogr_profil=1;yon_sonuc=1;yon_guncelle=0;yon_profil=2;
