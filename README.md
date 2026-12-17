# Odak

SRA Atölye'nin Beceri Gelişim Sistemi'ndeki odaklanma ve kısa süreli hafıza uygulaması. Egzersizler gerçek hayatta yapılır; telefon yalnızca süreyi tutar, sonucu yazar ve aşamayı takip eder.

## Egzersizler

**Odaklanma (10 dakika).** Gerçek bir nesneye bakılır. Telefon yanda durur, ekran kararır ve kısılır. Aklın kaydığı fark edilince ekrana bir kez dokunulur. 10 dakika dolunca zil çalar. Sonra istenirse nesne yazılır; yazı kayıtlarda durur ve paylaşılabilir.

Odaklanmanın aşaması yoktur: her gün 10 dakika. Son 7 gün, aklın kaç kez kaydığı ve en uzun kesintisiz odak tutulur. Oturum sürerken uygulamadan çıkılırsa ya da erken bitirilirse o gün "yarıda kaldı" yazılır.

**Kısa süreli hafıza (üç adım).** Üç adım art arda yapılır; her adımda bakış 20 saniyedir.

1. **Nesne sayma.** Bir yere bakılır. İkinci zilde arkası dönülür, görülen nesneler sesli söylenir ve her biri için ekrana dokunulur. Sonra dönüp kontrol edilir: söylenmeyen ve orada olmayan nesneler girilir. Yerdeki nesnelerin hepsi, hiç yanlış söylenmeden sayılınca tutar. Yerde aşamanın istediğinden az nesne çıkarsa deneme sayılmaz, başka bir yerle yeniden denenir.
2. **Aynı yerde konum.** Aynı yere 20 saniye daha bakılır. Sonra her nesne yeriyle söylenir ("kalem, defterin sağında"). En az aşamanın istediği kadar nesne yeriyle doğru söylenince ve hiç yanlış yer olmayınca tutar.
3. **Yeni yerde konum.** Başka bir yere geçilir (o gün sayma yapılan yer olamaz) ve nesneler aynı şekilde yerleriyle söylenir.

| Adım | Başlangıç | Son | Artış |
|---|---|---|---|
| Nesne sayma | 5 nesne | 20 nesne | Her aşamada 1 nesne |
| Aynı yerde konum | 5 nesnenin yeri | 20 nesnenin yeri | Her aşamada 1 nesne |
| Yeni yerde konum | 3 nesnenin yeri | 20 nesnenin yeri | Her aşamada 1 nesne |

Her gün başka bir yer seçilir; son 7 günde bakılan yer için uyarı çıkar. Yer önerileri gereken nesne sayısına göre küçük, orta ya da büyük alanlardan gelir. Bir adım yarıda bırakılırsa Bugün sayfasındaki **Devam et** düğmesiyle kalınan yerden sürdürülür.

## Aşama kuralları

- Kolaydan zora gidilir; aşama atlanmaz.
- Bir adım üç gün üst üste tutunca 1 nesne artar. Bir gün tutmazsa ya da o adım yapılmazsa o adımın sayacı sıfırlanır.
- Üç adımın sayaçları birbirinden bağımsızdır; biri takılırsa diğerleri beklemez.
- Günün yalnızca ilk geçerli denemesi sayılır; sonrakiler alıştırmadır.
- Ayarlar'dan aşama elle ayarlanabilir (kâğıtta geçilen aşamalar için); o adımın sayacı sıfırlanır.

Kayıtlar yalnızca telefonda tutulur; uygulamanın internet izni yoktur.

## Neden gerçek hayatta?

Telefondaki beyin egzersizleri çalışılan görevi geliştirir, ama günlük hayata geniş aktarım için kanıt zayıftır (Simons ve ark., 2016, [doi:10.1177/1529100616661983](https://doi.org/10.1177/1529100616661983); Sala ve Gobet, 2019, [doi:10.1016/j.tics.2018.10.004](https://doi.org/10.1016/j.tics.2018.10.004)). Bu yüzden egzersizler gerçek yerlerde ve gerçek nesnelerle yapılır. 10 dakika, 20 saniye, nesne sayıları ve "üç gün" kuralı bilimsel eşik değil, pratik seçimlerdir.

## Telefona kurmak

1. Deponun **Releases** sayfasını aç.
2. En üstteki **Odak-1.0.N.apk** dosyasını indirip aç.
3. "Bilinmeyen uygulamalar" uyarısı çıkarsa bu kaynağa izin ver ve **Yükle**'ye bas.

Yeni sürüm eskisinin üstüne kurulur; kayıtların silinmez.

## Yenilikler

Uygulamadaki **Ayarlar → Yenilikler** bölümüyle aynıdır.

### Sürüm 1.0 (Aralık 2026)

- İlk sürüm.
- Odaklanma: bir nesneye 10 dakika bakılır. Aklının kaç kez kaydığı ve en uzun kesintisiz odak yazılır; son 7 gün görünür.
- Kısa süreli hafıza: nesne sayma, aynı yerde konum ve yeni yerde konum. Üç adım art arda yapılır, her birinin kendi merdiveni vardır.
- Nesne sayma ve aynı yerde konum 5 nesneden, yeni yerde konum 3 nesneden başlar; 20 nesneye kadar çıkar. Bakış her adımda 20 saniyedir.
- Bir adım üç gün üst üste tutunca 1 nesne artar.

## Dosyalar

| Dosya | İçinde ne var |
|---|---|
| `app/src/main/assets/index.html` | Sayfanın iskeleti |
| `app/src/main/assets/cekirdek.js` | Kurallar: merdivenler, üç gün kuralı, son 7 gün, öneriler, ölçüler |
| `app/src/main/assets/uygulama.js` | Ekranlar ve Yenilikler listesi |
| `app/src/main/assets/stil.css` | Görünüm |
| `app/src/main/java/…/MainActivity.java` | Android kabuğu: titreşim, ekranı açık tutma, karartma, paylaşma |
| `keys/` | Deneme imza anahtarı (bkz. `keys/README.md`) |
| `test/` | Denemeler |

Paket adı `com.sraatolye.odak`. Uygulamanın adı değişirse şu yerler değişir: `strings.xml`, `index.html` başlığı, `uygulama.js` içindeki `AD`, `settings.gradle`, `.github/workflows/apk.yml` içindeki `AD`.

## Derleme ve denemeler

`main` dalına her yüklemede GitHub, APK'yı kendiliğinden derler, imzasının depodaki deneme anahtarıyla aynı olduğunu denetler ve Releases sayfasına koyar (Actions → Android APK). Derleme hata verirse kaydı Issues'a yazılır.

- Kurallar: `node test/cekirdek_test.js`
- Ekranlar: `python3 test/ekran_test.py /tmp/ekran` (Playwright ile telefon boyutunda açar, saati ilerletip egzersizleri dört gün boyunca yapar, ekran görüntüsü alır)
