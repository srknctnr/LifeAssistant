# Kurulum: yeni sürümü açmak

Sıra önemli: **önce veritabanı, sonra birleştirme.** Yeni ekranlar yeni
tabloları okuyor; kod önce yayınlanırsa Bugün ve Hafta açılmaz. Veritabanı
adımı eski sürümü bozmaz, aradaki sürede uygulama çalışmaya devam eder.

**Durum (2027-01-01):** 1, 2 ve 4 canlı projede yapıldı. Kalan: telefona
kurmak (3), **dönüş adresi (6a)** ve isteğe bağlı olarak Google ile giriş (6b)
ile Google Takvim (5). Aşağısı sıfırdan kurulum içindir.

1, 2 ve 6a zorunlu. Ötekiler isteğe bağlı ve birbirinden bağımsız; yapılmazsa o
özellik kapalı durur, geri kalanı çalışır.

## 1. Veritabanı (zorunlu)

Supabase → SQL Editor'da bu dosyaları **bu sırayla**, her birini bir kez
çalıştır (`supabase/migrations/`):

1. `20270101010000_add_amount_history.sql`: geçmiş ayları sabitler
2. `20270101020000_add_meals_and_shopping.sql`: yemek planı, market
3. `20270101030000_add_family_and_me_time.sql`: aile zamanı, sana ait zaman
4. `20270101040000_add_price_tracking.sql`: ürün linki, fiyat geçmişi
5. `20270101050000_add_google_calendar.sql`: Google bağlantısı
6. `20270101060000_add_cron_secret_check.sql`: günlük fiyat kontrolünün anahtarı

"already exists" hatası dosyanın zaten uygulandığını gösterir; atla.

## 2. Yayın (zorunlu)

`claude/gallant-lamport-mwdywc` dalını `main`'e birleştir. GitHub Pages
kendiliğinden yayınlar, Android uygulaması da aynı anda derlenir.

## 3. Telefon uygulaması ve widget'lar

1. Telefonda Chrome ile aç:
   `https://github.com/srknctnr/LifeAssistant/releases/tag/android`
2. `life-assistant.apk` dosyasını indir ve aç. Android "bilinmeyen
   uygulama" izni ister; Chrome için izin ver.
3. Uygulamaya e-posta ve şifrenle gir. Widget'lar ilk girişten sonra dolar.
4. Ana ekranda boş yere uzun bas → Widget'lar → Life Assistant.

Uygulama siteyi açar; ekranlar değiştiğinde yeniden kurman gerekmez. Yalnız
widget'lar değişirse yeni APK gerekir.

**Widget'lar ne zaman yenilenir?** Uygulama her açıldığında önündeki sekiz
günü hazırlar. Gün değişince widget kendi geçer. Başka bir telefondan eklenen
şey, sen uygulamayı açınca görünür.

**İmza (isteğe bağlı).** Yeni APK'nın eskisinin üzerine kurulabilmesi için tek
seferlik bir anahtar:

```
docker run --rm -it -v "$PWD:/k" -w /k eclipse-temurin:21 keytool -genkeypair -keystore release.keystore -alias lifeassistant -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Life Assistant"
docker run --rm -v "$PWD:/k" -w /k eclipse-temurin:21 base64 -w0 release.keystore
```

GitHub → Settings → Secrets → Actions: ikinci komutun çıktısını
`ANDROID_KEYSTORE`, seçtiğin parolayı `ANDROID_KEYSTORE_PASSWORD` olarak ekle.
Dosyayı depoya koyma, güvenli bir yerde sakla.

Yalnız Chrome'dan kurmak istersen: siteyi aç → menü → **Ana ekrana ekle**.
Logodan açılır, ama bu kurulumda widget olmaz.

## 4. Fiyat takibi

Linkten fiyat bakan parça Supabase'de çalışan bir fonksiyon. `<ref>`,
Supabase adresindeki proje kodudur.

```
npx supabase login
npx supabase functions deploy check-prices --project-ref <ref> --use-api
```

Bu kadarıyla "Fiyatına bak" ve "Şimdi bak" çalışır. Her gün kendiliğinden
bakması için Supabase → Database → Extensions'dan `pg_cron` ve `pg_net`'i aç,
sonra SQL Editor'da çalıştır. Anahtarı veritabanı üretir, kimsenin görmesi
gerekmez:

```sql
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret');

select cron.schedule('check-prices', '17 4 * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/check-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets
       where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
$$);
```

Bazı mağazalar otomatik bakmaya izin vermez. Uygulama bunu söyler ve fiyatı
senden ister; engeli aşmaya çalışmaz.

## 5. Google Takvim

1. [Google Cloud Console](https://console.cloud.google.com): yeni proje →
   APIs & Services → Library → **Google Calendar API** → Enable.
2. OAuth consent screen → External. Kapsam:
   `https://www.googleapis.com/auth/calendar.events`. Sonra yayın durumunu
   **In production** yap. "Testing" durumunda Google bağlantıyı 7 günde bir
   düşürür.
3. Credentials → Create → OAuth client ID → **Web application**. Authorized
   JavaScript origins: `https://srknctnr.github.io`
4. Client ID ve secret'ı fonksiyona ver ve yükle:

```
npx supabase secrets set GOOGLE_CLIENT_ID=<id> GOOGLE_CLIENT_SECRET=<secret> --project-ref <ref>
npx supabase functions deploy google-calendar --project-ref <ref> --use-api
```

5. GitHub → Settings → Secrets → Actions: `VITE_GOOGLE_CLIENT_ID` = Client ID.
   Actions → Deploy to GitHub Pages → Run workflow.
6. Siteyi **Chrome'da** aç → Hesabın → Google Takvim'i bağla. Google "bu
   uygulama doğrulanmadı" der: Gelişmiş → devam et. Bir kez bağlayınca telefon
   uygulamasında da çalışır.

Planların Google'a kopyalanır, oradaki işlerin haftanda görünür. Google
tarafında kopyayı değiştirmek buradaki planı değiştirmez.

## 6. Giriş

### 6a. Dönüş adresi (zorunlu)

Yanlışsa "Şifremi unuttum" ve hesap doğrulama e-postaları başka siteye gider.
Bağlantı, e-posta istendiği andaki adresi taşır: ayarı değiştirdikten sonra
yeni e-posta iste. Site URL 2027-01-02'de düzeltildi; eski `netlify.app`
adresi listede duruyorsa sil.

[Authentication → URL Configuration](https://supabase.com/dashboard/project/bjxwfyyojcbvvkocwupt/auth/url-configuration):

- Site URL: `https://srknctnr.github.io/LifeAssistant/`
- Redirect URLs → Add URL, ikisi de:
  - `https://srknctnr.github.io/LifeAssistant/**`
  - `com.lifeassistant.app://auth`

### 6b. Google ile giriş (ücretsiz)

1. [Google Cloud](https://console.cloud.google.com/auth/overview): proje aç,
   **Get started** ile uygulama adını ve e-postanı gir, **External** seç.
2. [Audience](https://console.cloud.google.com/auth/audience) → **Publish
   app**. "Testing" kalırsa yalnız eklediğin test hesapları girebilir.
3. [Clients → Create](https://console.cloud.google.com/auth/clients/create) →
   **Web application**.
   - Authorized JavaScript origins: `https://srknctnr.github.io`
   - Authorized redirect URIs:
     `https://bjxwfyyojcbvvkocwupt.supabase.co/auth/v1/callback`
4. Client ID ve secret'ı
   [Supabase → Providers → Google](https://supabase.com/dashboard/project/bjxwfyyojcbvvkocwupt/auth/providers?provider=Google)
   sayfasına yapıştır, **Enable** → Save. Secret'ı başka yere yazma.

Düğme kendiliğinden çıkar, yeni yayın gerekmez. Aynı e-postayla girersen aynı
hesap açılır, verilerin yerindedir. Aynı istemci Google Takvim (5) için de
kullanılır.

### 6c. Apple ile giriş (ücretli hesap ister)

Apple Developer Program üyeliği (yılda 99 USD) gerekir. App ID, Services ID
ve anahtar açılır; dönüş adresi 6b'dekiyle aynıdır. Bilgiler Supabase →
Providers → Apple'a girilir. Apple gizli anahtarı **6 ayda bir** yenilemeni
ister, yoksa giriş durur. "E-postamı gizle" seçilirse Apple başka bir adres
verir ve **ayrı, boş bir hesap** açılır.

Telefon uygulamasında ikisi de sistem tarayıcısında açılıp geri döner; bunun
için bu bölümden sonra derlenmiş APK gerekir, eskisi "yeni sürümü kur" der.
