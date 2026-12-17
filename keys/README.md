# Deneme imza anahtarı

`deneme-anahtari.p12` (şifre: `odak-deneme`, takma ad: `odak`) Odak'ın deneme APK'larını imzalar. Gizli değildir.
Her deneme sürümü aynı anahtarla imzalandığı için yeni sürüm eskisinin üstüne kurulur, kayıtlar silinmez.
Bu dosya silinmemeli ve değiştirilmemeli: başka bir anahtarla imzalanan sürüm, telefondaki uygulamanın üstüne kurulmaz.

Anahtarın parmak izi (SHA-256):
`95:27:9C:37:14:BD:8B:AB:11:F9:17:3B:AB:64:01:7A:A4:6F:6B:8D:6B:AA:99:80:43:99:65:11:B1:30:5E:EF`

GitHub'daki derleme her APK'da bu parmak izini denetler; tutmazsa derleme durur.

Google Play'e yüklenecek paket bu anahtarla değil, ayrı tutulan gizli bir yükleme anahtarıyla imzalanacak. O anahtar bu depoya konmaz.
