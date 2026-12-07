# YDS Çalışma

Arkadaşın telefonuna kurulan YDS çalışma uygulaması. Kod bu depoda (herkese açık) ve GitHub Pages'te yayında. Giriş ve veriler Supabase'te (`yds-calisma` projesi). İçerik ve sonuç yedekleri gizli `yds-calisma-veri` deposunda.

- Uygulama adresi: `https://anilberatbilgic.github.io/yds-calisma/`
- Arkadaş için kurulum sayfası: `https://anilberatbilgic.github.io/yds-calisma/kurulum.html`
- Tasarım: "YDS Çalışma — Bulut sürümü tasarımı" (Claude Docs)

Aşağıdaki komutlar için bilgisayarında Git ve Node.js (sürüm 20 ya da üstü) kurulu olmalı. Her komutu ayrı ayrı çalıştır.

## Nasıl çalışıyor

- Uygulama yalnızca Supabase'le konuşur: e-posta ve şifreyle giriş, içerik okuma, sonuç yazma.
- İçerik `yds-calisma-veri` deposunun `icerik/` klasöründe yazılır. Depoya her gönderimde bir GitHub işi bu dosyaları Supabase'e aktarır.
- Sonuçlar her gece ve pazar akşamı başka bir GitHub işiyle Supabase'ten aynı deponun `sonuclar/` klasörüne yedeklenir.
- Her pazar 20:44'te Claude'un zamanlanmış görevi sonuçlara bakıp gelecek haftayı yazar (`otomasyon/HAFTALIK.md`).

## Hesaplar

Dışarıdan kayıt kapalıdır. Hesapları Supabase panelinde **Authentication → Users → Add user** ile sen açarsın. Hesabın uygulamaya girebilmesi için `profil` tablosunda bir satırı olmalı (rol: `ogrenci` ya da `yonetici`). Şifre unutulursa aynı yerden yenisini koyarsın.

## İçerik kontrolü

Göndermeden önce kontrol et (bu depodaki aracı, veri deposundaki `icerik` klasörüne çevir):

```
node tools/validate-content.mjs ../yds-calisma-veri/icerik
```

## Kod güncellemesi

Kodda her değişiklikte iki sürüm numarasını birlikte artır, yoksa telefon yeni sürümü almaz:

- `js/config.js` → `APP_VERSION`
- `sw.js` → `VERSION`

Testler bunu kontrol eder:

```
npm test
```

## Bilgisayarda deneme

Sahte bir Supabase ile yerelde çalıştırır (örnek içerik `tests/fixtures/icerik`):

```
node tools/dev-server.mjs
```

Sonra tarayıcıda `http://localhost:8080/?dev=1` adresini aç. E-posta olarak herhangi bir adres (yönetici için `yonetici@dev`), şifre olarak `dev` yaz.
