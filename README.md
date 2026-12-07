# YDS Çalışma

Arkadaşın telefonuna kurulan YDS çalışma uygulaması. Kod bu depoda (herkese açık), plan ve sonuçlar gizli `yds-calisma-veri` deposunda.

- Uygulama adresi: `https://anilberatbilgic.github.io/yds-calisma/`
- Arkadaş için kurulum sayfası: `https://anilberatbilgic.github.io/yds-calisma/kurulum.html`
- Tasarım: `docs/superpowers/specs/2026-12-02-yds-calisma-uygulamasi-design.md`

Aşağıdaki komutlar için bilgisayarında Git ve Node.js (sürüm 20 ya da üstü) kurulu olmalı. Her komutu ayrı ayrı çalıştır.

## A. Depoları aç (bir kez)

1. github.com/new adresinde **yds-calisma** adlı, **Public** bir depo aç. README ekleme, boş kalsın.
2. Yine github.com/new adresinde **yds-calisma-veri** adlı, **Private** bir depo aç. **Add a README file** kutusunu işaretle (depo boş kalmamalı).

## B. GitHub Pages'i aç (bir kez)

1. `yds-calisma` deposunda **Settings → Pages** bölümüne gir.
2. **Source: Deploy from a branch**, **Branch: main**, klasör **/ (root)** seç ve **Save**'e bas.
3. Birkaç dakika sonra uygulama yukarıdaki adreste açılır.

## C. Token üret (bir kez)

1. GitHub'da sağ üstteki profil resmi → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Token name:** `yds-calisma`
3. **Expiration:** Custom → `30 Nisan 2027`
4. **Repository access:** Only select repositories → `yds-calisma-veri`
5. **Permissions → Repository permissions → Contents:** Read and write
6. **Generate token**'a bas ve token'ı kopyala. Token'ı sohbete, bir dosyaya ya da başka bir yere yapıştırma; bir sonraki adımda doğrudan komuta vereceksin.

## D. Token'ı şifreleyip uygulamaya koy

1. Tarayıcıda `https://anilberatbilgic.github.io/yds-calisma/sifrele.html` adresini aç. Sayfa hiçbir yere bir şey göndermez; şifreleme tarayıcının içinde yapılır.
2. Token'ı ve arkadaşına vereceğin parolayı yaz, **Şifrele**'ye bas. Parola en az 14 karakter olmalı; en kolayı 3-4 rastgele kelime (ör. `mavi deniz kitap kalem`). Şifreli token herkese açık kodda durduğu için kısa bir parola bilgisayarla denenerek bulunabilir.
3. Çıkan `export const ENCRYPTED_TOKEN = {...};` satırını `js/config.js` dosyasındaki `export const ENCRYPTED_TOKEN = null;` satırının yerine koy (ya da Claude'a gönder, o koysun). Bu satır şifreli olduğu için paylaşılabilir. Token'ı ve parolayı kimseye yazma; parolayı yalnızca arkadaşına ver.
4. Sürümü artır (bkz. F) ve gönder.

Parolayı değiştirmek gerekirse yeni bir token da üret ve eskisini GitHub'dan sil, çünkü eski şifreli token git geçmişinde kalır.

Aynı işi Node.js ile de yapabilirsin: `node tools/encrypt-token.mjs` (ilk satır token, ikinci satır parola).

## E. Haftalık iş: içerik gönderme

İçerik `yds-calisma-veri` deposunun `icerik/` klasöründe durur:

```
icerik/ayar.json
icerik/haftalar/<haftanın pazartesisi>.json
icerik/alistirmalar/<set-kimliği>.json
icerik/denemeler/<deneme-kimliği>.json
icerik/sozluk/<haftanın pazartesisi>.json
```

Göndermeden önce kontrol et (bu depodaki aracı, veri deposundaki `icerik` klasörüne çevir):

```
node tools/validate-content.mjs ../yds-calisma-veri/icerik
```

`Tamam: N dosya` yazarsa veri deposunda gönder:

```
git add icerik
```

```
git commit -m "hafta içeriği"
```

```
git push
```

Arkadaşın uygulamayı bir sonraki açışında yeni içerik gelir. Sonuçlar `sonuclar/` klasörüne kendiliğinden yazılır; bu klasöre elle dokunma.

## F. Kod güncellemesi

Kodda her değişiklikte iki sürüm numarasını birlikte artır, yoksa telefon yeni sürümü almaz:

- `js/config.js` → `APP_VERSION`
- `sw.js` → `VERSION`

Testler bunu kontrol eder:

```
npm test
```

## G. Bilgisayarda deneme

Sahte bir GitHub ile yerelde çalıştırır (örnek içerik `tests/fixtures/icerik`):

```
node tools/dev-server.mjs
```

Sonra tarayıcıda `http://localhost:8080/?dev=1` adresini aç; parola olarak herhangi bir şey yazabilirsin.
