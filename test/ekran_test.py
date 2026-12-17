"""Uygulama sayfasının uçtan uca denemesi.

Kullanım: python3 test/ekran_test.py [ekran_goruntusu_klasoru]
Sayfayı telefon boyutunda açar, sahte bir telefon köprüsü (Kabuk) takar, saati elle ilerletir:
odaklanmayı ve kısa süreli hafızanın üç adımını dört gün boyunca yapar; aşama geçişini, alıştırmayı,
geçersiz denemeyi, yarıda bırakıp devam etmeyi, geri tuşunu, kayıtları ve ayarları dener;
her adımda ekran görüntüsü alır.
"""
import datetime
import functools
import http.server
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'src', 'main', 'assets')
CIKTI = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ekran'
os.makedirs(CIKTI, exist_ok=True)
PORT = 8871
TR = datetime.timezone(datetime.timedelta(hours=3))

SAHTE_KOPRU = """
window.__kopru = [];
window.__olaylar = [];
window.Kabuk = {
  ekranAcik(a) { window.__kopru.push(['ekranAcik', a]); },
  karanlik(a) { window.__kopru.push(['karanlik', a]); },
  parlaklik(d) { window.__kopru.push(['parlaklik', d]); },
  titret(d) { window.__kopru.push(['titret', d]); },
  paylas(m) { window.__kopru.push(['paylas', m]); },
  surum() { return '1.0.7'; },
};
"""

hatalar = []
kontroller = []


def kontrol(ad, kosul, ayrinti=''):
    kontroller.append((ad, bool(kosul)))
    print(('  TAMAM ' if kosul else '  HATA  ') + ad + (('  → ' + str(ayrinti)) if not kosul and ayrinti != '' else ''))


def sunucu():
    class Sessiz(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Sessiz, directory=KOK))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def main():
    srv = sunucu()
    with sync_playwright() as p:
        tarayici = p.chromium.launch()
        baglam = tarayici.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True,
                                      has_touch=True, locale='tr-TR', timezone_id='Europe/Istanbul')
        baglam.add_init_script(SAHTE_KOPRU)
        s = baglam.new_page()
        s.on('pageerror', lambda e: hatalar.append('pageerror: ' + str(e)))
        s.on('console', lambda m: hatalar.append('console: ' + m.text) if m.type == 'error' else None)
        baslangic = datetime.datetime(2026, 12, 17, 9, 0, 0, tzinfo=TR)
        s.clock.install(time=baslangic)
        s.goto(f'http://127.0.0.1:{PORT}/index.html')
        s.clock.pause_at(baslangic + datetime.timedelta(seconds=1))

        g = lambda ad: s.screenshot(path=os.path.join(CIKTI, ad + '.png'))
        yazi = lambda sec: s.locator(sec).inner_text()
        kopru = lambda: s.evaluate('window.__kopru')
        olaylar = lambda: s.evaluate('window.__olaylar')
        durum = lambda tur: s.evaluate(f"UYGULAMA.durum('{tur}')")
        kayitlar = lambda: s.evaluate('UYGULAMA.veri().kayitlar')
        kart = lambda tur: s.locator(f'[data-kart="{tur}"]')
        satir = lambda tur: yazi(f'[data-kart="hafiza"] [data-adim="{tur}"]')
        kutu = lambda tur: s.locator(f'[data-kart="hafiza"] [data-adim="{tur}"] .kutular i.dolu').count()
        dugme = lambda ad: s.locator(f'[data-eylem="{ad}"]')
        kapat_alt = lambda: s.locator('#ekran .ekran-alt [data-eylem="akis-kapat"]').click()
        nokta = lambda: s.locator('[data-kart="odak"] .gun-nokta').evaluate_all('l => l.map(x => x.className.trim())')

        def odak_oturumu(nesne, dokunuslar=(), bitir=None):
            """Odak oturumunu Bugün sayfasından başlatır; dokunuşlar başlangıçtan sonraki milisaniye."""
            dugme('odak-ac').click()
            if nesne:
                s.fill('#nesne', nesne)
            dugme('odak-basla').click()
            s.clock.run_for(5000)
            gecen = 0
            for t in dokunuslar:
                s.clock.run_for(t - gecen)
                gecen = t
                s.locator('#karanlik').click(position={'x': 195, 'y': 520})
            if bitir == 'erken':
                s.clock.run_for(1000)
                s.locator('#bitir').dispatch_event('pointerdown')
                s.clock.run_for(1600)
            elif bitir == 'cikti':
                s.clock.run_for(1000)
                s.evaluate('window.kabukArkaPlan()')
            else:
                s.clock.run_for(600000 - gecen + 300)

        def adim(sayilan, kacirilan=0, yanlis=0, yer=None, kaydet=True):
            """Açık hazırlık ya da giriş ekranından bir hafıza adımını yapar: bak, söyle, kontrol et."""
            if yer is not None:
                s.fill('#yer', yer)
            dugme('adim-basla').click()
            s.clock.run_for(3000 + 20000 + 300)
            for _ in range(sayilan):
                dugme('say-artir').click()
            dugme('say-bitti').click()
            for _ in range(kacirilan):
                dugme('kacirilan-artir').click()
            for _ in range(yanlis):
                dugme('yanlis-artir').click()
            if kaydet:
                dugme('adim-kaydet').click()

        def ertesi_gun():
            s.clock.run_for(24 * 3600 * 1000)
            s.clock.run_for(31000)

        print('1) Boş başlangıç')
        g('01-bugun-bos')
        kontrol('Başlık ve tarih', yazi('.ust h1') == 'Odak' and yazi('#tarih') == '17 Aralık, Perşembe', yazi('#tarih'))
        kontrol('İki kart', kart('odak').count() == 1 and kart('hafiza').count() == 1)
        kontrol('Odaklanma: 10 dakika, son 7 gün boş', '10 dakika' in yazi('[data-kart="odak"] .egz-bas') and '0/7 gün tamamlandı' in yazi('[data-kart="odak"]')
                and len(nokta()) == 7 and nokta()[-1].split() == ['gun-nokta', 'bugun'], nokta())
        kontrol('Son 7 günün adları', s.locator('[data-kart="odak"] .gun-nokta small').all_inner_texts() == ['Cu', 'Ct', 'Pz', 'Pt', 'Sa', 'Ça', 'Bugün'],
                s.locator('[data-kart="odak"] .gun-nokta small').all_inner_texts())
        kontrol('Odaklanma: yapılmadı, Başla', 'Bugün henüz yapılmadı.' in yazi('[data-kart="odak"]') and yazi('[data-kart="odak"] .btn') == 'Başla')
        kontrol('Üç adım ve başlangıç aşamaları', 'Aşama 1/16 · 5 nesne' in satir('sayma') and 'Aşama 1/16 · 5 nesnenin yeri' in satir('ayniYer')
                and 'Aşama 1/18 · 3 nesnenin yeri' in satir('yeniYer'), [satir(t) for t in ('sayma', 'ayniYer', 'yeniYer')])
        kontrol('Hafıza: Başla', yazi('[data-kart="hafiza"] .btn') == 'Başla' and 'Üç adım art arda' in yazi('[data-kart="hafiza"]'))

        print('2) Odaklanma hazırlığı')
        dugme('odak-ac').click()
        kontrol('Hazırlık: 10 dakika', s.locator('#ekran').is_visible() and yazi('.asama-bant') == '10 dakika', yazi('.asama-bant'))
        dugme('odak-basla').click()
        kontrol('Nesne yazılmadan başlamaz', 'Önce neye bakacağını' in yazi('#tost') and s.locator('#karanlik').is_hidden())
        dugme('nesne-oner').click()
        kontrol('Öner bir nesne yazdı', len(s.input_value('#nesne')) > 2, s.input_value('#nesne'))
        s.fill('#nesne', 'bir kalem')
        g('02-odak-hazirlik')

        print('3) Odak oturumu: 10 dakika, karanlık ekran, kayma dokunuşları')
        dugme('odak-basla').click()
        kontrol('Karanlık ekran açıldı', s.locator('#karanlik').is_visible() and s.locator('#ekran').is_hidden())
        k = kopru()
        kontrol('Ekran açık, karanlık, kısık', ['ekranAcik', True] in k and ['karanlik', True] in k and ['parlaklik', '0.08'] in k, k)
        kontrol('5 saniyelik hazırlık', yazi('#kUst') == 'Telefonu bırak' and yazi('#kSayi') == '5')
        s.locator('#karanlik').click(position={'x': 195, 'y': 520})
        s.clock.run_for(5200)
        kontrol('Hazırlıktaki dokunuş sayılmadı', s.evaluate('UYGULAMA.akis().dokunuslar.length') == 0)
        kontrol('Zil çaldı, nesneye bak', yazi('#kUst') == 'Nesneye bak' and ['zil', 'bak'] in olaylar())
        g('03a-nesneye-bak')
        s.clock.run_for(9800)  # başlangıçtan 10 sn sonra
        s.locator('#karanlik').click(position={'x': 195, 'y': 520})
        s.clock.run_for(300)
        s.locator('#karanlik').click(position={'x': 195, 'y': 520})  # 0,3 sn sonra: aynı kayma
        s.clock.run_for(14700)  # 25 sn
        s.locator('#karanlik').click(position={'x': 120, 'y': 300})
        s.clock.run_for(15000)  # 40 sn
        s.locator('#karanlik').click(position={'x': 260, 'y': 700})
        kontrol('Üç kayma sayıldı (çift dokunuş tek)', yazi('#kSayi') == '3')
        g('03b-uc-kayma')
        s.clock.run_for(540000)  # 9 dk 40 sn: süre dolmadı
        kontrol('9 dk 40 sn: oturum sürüyor', s.locator('#karanlik').is_visible())
        s.clock.run_for(20300)  # 10 dk 0,3 sn
        kontrol('10 dakika dolunca sonuç ekranı', s.locator('#karanlik').is_hidden() and yazi('.sonuc h3') == 'Tamamlandı', yazi('#ekran'))
        k = kopru()
        kontrol('Ekran normale döndü', ['karanlik', False] in k and ['parlaklik', '-1'] in k and ['ekranAcik', False] in k, k[-6:])
        kontrol('Bitiş zili', ['zil', 'bitis'] in olaylar())
        kontrol('Kayma 3, en uzun 9 dk 20 sn', yazi('.olcu-izgara').replace('\n', ' ').startswith('3 ') and '9 dk 20 sn' in yazi('.olcu-izgara'), yazi('.olcu-izgara'))
        kontrol('Sonuçta son 7 gün: 1/7', '1/7 gün tamamlandı' in yazi('.asama-kart') and s.locator('.asama-kart .gun-nokta.tamam').count() == 1, yazi('.asama-kart'))
        r = kayitlar()[-1]
        kontrol('Kayıt: sayıldı, tamam, 600 sn, dokunuşlar', r['sayildi'] and r['basarili'] and r['hedefSn'] == 600 and r['dokunuslar'] == [10000, 25000, 40000], r)
        kontrol('Paylaş yazı yokken kapalı', s.locator('#ekran [data-eylem="yazi-paylas"]').is_disabled())
        s.fill('#betimleme', 'Mavi, altıgen gövdeli bir kalem. Ucunda ısırık izleri var.\nBana okul yıllarımı hatırlattı.')
        kontrol('Yazı kendiliğinden kaydedildi', 'altıgen' in kayitlar()[-1].get('yazi', '') and yazi('#yaziDurum') == 'Yazı kaydedildi.')
        s.locator('#ekran [data-eylem="yazi-paylas"]').click()
        paylasilan = [x for x in kopru() if x[0] == 'paylas']
        kontrol('Yazı paylaşıldı (nesne, yazı, tarih, 10 dk)', paylasilan and paylasilan[-1][1].startswith('bir kalem\n\nMavi') and '17 Aralık' in paylasilan[-1][1]
                and '10 dk odaklanma' in paylasilan[-1][1], paylasilan)
        g('04-odak-sonuc')
        kapat_alt()
        kontrol('Bugün: tamamlandı, Alıştırma yap', 'Bugün tamamlandı. Aklın 3 kez kaydı.' in yazi('[data-kart="odak"]') and yazi('[data-kart="odak"] .btn') == 'Alıştırma yap')
        kontrol('Bugünün noktası dolu', 'tamam' in nokta()[-1] and '1/7 gün tamamlandı' in yazi('[data-kart="odak"]'))
        g('05-bugun-odak-tamam')

        print('4) Alıştırma, erken bitirme, yarıda kalma')
        dugme('odak-ac').click()
        kontrol('Hazırlıkta Alıştırma rozeti', 'Alıştırma' in yazi('.asama-bant'))
        s.locator('[data-eylem="akis-kapat"]').first.click()
        odak_oturumu('bir tespih', bitir='erken')
        kontrol('Basılı tutunca erken bitti', yazi('.sonuc h3') == 'Erken bitirildi' and 'hedef 10 dakikaydı' in yazi('.sonuc p'), yazi('#ekran'))
        kontrol('Alıştırma son 7 güne eklenmedi', 'Alıştırma' in yazi('.asama-kart') and kayitlar()[-1]['sayildi'] is False)
        kapat_alt()
        kontrol('Bugün hâlâ tamamlandı', 'Bugün tamamlandı.' in yazi('[data-kart="odak"]') and 'tamam' in nokta()[-1])
        dugme('odak-ac').click()
        s.fill('#nesne', 'bir taş')
        dugme('odak-basla').click()
        s.clock.run_for(2000)
        s.locator('#bitir').dispatch_event('pointerdown')
        s.clock.run_for(1600)
        kontrol('Zil çalmadan bitirince kayıt yok, hazırlığa döner', len(kayitlar()) == 2 and 'Oturum başlamadan' in yazi('#tost') and s.input_value('#nesne') == 'bir taş')
        dugme('odak-basla').click()
        s.clock.run_for(6000)
        s.locator('#bitir').dispatch_event('pointerdown')
        s.clock.run_for(800)
        s.evaluate("document.dispatchEvent(new PointerEvent('pointerup'))")
        s.clock.run_for(1500)
        kontrol('Kısa basış bitirmez', s.locator('#karanlik').is_visible())
        s.evaluate('window.kabukArkaPlan()')
        kontrol('Uygulamadan çıkınca yarıda kaldı', yazi('.sonuc h3') == 'Yarıda kaldı')
        kapat_alt()

        print('5) Kısa süreli hafıza: üç adım')
        dugme('hafiza-ac').click()
        kontrol('Hazırlık: üç adımın listesi, 1. adım şimdi', s.locator('.adim-listesi li').count() == 3 and 'simdi' in (s.locator('.adim-listesi li >> nth=0').get_attribute('class') or ''))
        cipler = s.locator('[data-eylem="yer-sec"]')
        kontrol('Üç küçük yer önerisi', cipler.count() == 3 and all(x in s.evaluate('CEKIRDEK.YERLER.kucuk') for x in cipler.all_inner_texts()), cipler.all_inner_texts())
        ilk = cipler.first.inner_text()
        cipler.first.click()
        kontrol('Öneri seçilince yazıldı', s.input_value('#yer') == ilk and 'secili' in (cipler.first.get_attribute('class') or ''))
        kontrol('En az 5 nesneli yer istenir', 'en az 5 nesne' in yazi('#ekran .ipucu'))
        s.fill('#yer', '')
        dugme('adim-basla').click()
        kontrol('Yer yazılmadan başlamaz', 'Önce nereye' in yazi('#tost'))
        s.fill('#yer', 'Komodinin üstü')
        g('06-hafiza-hazirlik')
        dugme('adim-basla').click()
        kontrol('Geri sayım: Hazırlan 3', yazi('.sayim .ust-yazi') == 'Hazırlan' and yazi('#buyukSayi') == '3')
        s.clock.run_for(1100)
        kontrol('Geri sayım 2', yazi('#buyukSayi') == '2')
        s.clock.run_for(2000)
        kontrol('Bak: 20 saniye', yazi('.sayim .ust-yazi') == 'Bak' and yazi('#buyukSayi') == '20', yazi('#ekran'))
        kontrol('Üç tık, sonra bak zili', [x for x in olaylar() if x[0] == 'zil'][-4:] == [['zil', 'tik']] * 3 + [['zil', 'bak']], olaylar()[-6:])
        s.clock.run_for(8000)
        kontrol('Bakış sayacı iniyor (12)', yazi('#buyukSayi') == '12')
        g('07-hafiza-bak')
        s.clock.run_for(12300)
        kontrol('Süre bitince sayma ekranı ve dön zili', 'Arkanı dön' in yazi('.yonerge') and ['zil', 'don'] in olaylar())
        for _ in range(6):
            dugme('say-artir').click()
        dugme('say-azalt').click()
        kontrol('Sayaç 5', yazi('#sayacSayi') == '5')
        g('08-hafiza-sayma')
        dugme('say-bitti').click()
        kontrol('Kontrol ekranı', yazi('#kontrolOzet') == 'Söylediğin 5 · Doğru 5 · Orada olan 5', yazi('#kontrolOzet'))
        for _ in range(7):
            dugme('yanlis-artir').click()
        kontrol('Yanlış, söylenenden fazla olamaz', yazi('#yanlis') == '5')
        for _ in range(5):
            dugme('yanlis-azalt').click()
        dugme('kacirilan-artir').click()
        kontrol('Özet canlı güncellenir', yazi('#kontrolOzet') == 'Söylediğin 5 · Doğru 5 · Orada olan 6', yazi('#kontrolOzet'))
        dugme('kacirilan-azalt').click()
        g('09-hafiza-kontrol')
        dugme('adim-kaydet').click()
        kontrol('Sayma: hepsi doğru', yazi('.sonuc h3') == 'Hepsi doğru' and '5 nesnenin hepsini' in yazi('.sonuc p'))
        kontrol('Aşama kartı 1/3, 1 nesne artar', '2 gün daha üst üste tutarsa 1 nesne artar.' in yazi('.asama-kart') and s.locator('.asama-kart .kutular i.dolu').count() == 1, yazi('.asama-kart'))
        kontrol('Sonraki adım düğmesi', yazi('[data-eylem="sonraki-adim"]') == 'Sonraki adım: Aynı yerde konum')
        g('10-sayma-sonuc')
        dugme('sonraki-adim').click()
        kontrol('2. adım: aynı yer, 1. adım işaretli', yazi('.yer-kutu b') == 'Komodinin üstü' and 'iyi' in (s.locator('.adim-listesi li >> nth=0').get_attribute('class') or '')
                and 'simdi' in (s.locator('.adim-listesi li >> nth=1').get_attribute('class') or ''))
        kontrol('Oturum içinde baştan başla kutusu yok', dugme('bastan').count() == 0)
        g('11-ayni-yer-giris')
        dugme('adim-basla').click()
        s.clock.run_for(3200)
        kontrol('Bakışta yerlere dikkat', 'Nesnelerin yerlerine dikkat et' in yazi('.sayim .alt-yazi'), yazi('.sayim'))
        s.clock.run_for(20100)
        kontrol('Konum sayacı', 'nesneyi yeriyle söyledim' in yazi('.sayac-alan') and 'En az 5 nesne' in yazi('.yonerge'))
        for _ in range(5):
            dugme('say-artir').click()
        dugme('say-bitti').click()
        kontrol('Konum kontrolü: yalnız yanlış sayacı', s.locator('#kacirilan').count() == 0 and yazi('#kontrolOzet') == 'Söylediğin 5 · Yeri doğru 5 · Gereken 5', yazi('#kontrolOzet'))
        g('12-konum-kontrol')
        dugme('adim-kaydet').click()
        kontrol('Aynı yer: hepsi doğru', yazi('.sonuc h3') == 'Hepsi doğru' and '5 nesneyi yeriyle doğru' in yazi('.sonuc p'))
        kontrol('Kayıt: oradaki nesne sayısı 5', kayitlar()[-1]['tur'] == 'ayniYer' and kayitlar()[-1]['yerdeki'] == 5 and kayitlar()[-1]['sayildi'], kayitlar()[-1])
        dugme('sonraki-adim').click()
        kontrol('3. adım: başka yer istenir', 'Komodinin üstü' in yazi('.yonerge') and 'komodinin üstü' not in s.locator('[data-eylem="yer-sec"]').all_inner_texts(),
                s.locator('[data-eylem="yer-sec"]').all_inner_texts())
        s.fill('#yer', 'komodinin ÜSTÜ')
        kontrol('Aynı yer uyarısı', s.locator('#yerUyari').is_visible() and 'Bugün bu yerde sayma yaptın' in yazi('#yerUyari'))
        dugme('adim-basla').click()
        kontrol('Aynı yerle başlamaz', 'Başka bir yer seç' in yazi('#tost') and s.locator('#yer').is_visible())
        s.fill('#yer', 'Balkon')
        kontrol('Başka yer: uyarı gider', s.locator('#yerUyari').is_hidden())
        g('13-yeni-yer-giris')
        adim(4)
        kontrol('Yeni yer: hepsi doğru', yazi('.sonuc h3') == 'Hepsi doğru' and '4 nesneyi yeriyle doğru' in yazi('.sonuc p'))
        kontrol('Sonda bugünün üç adımı işaretli', s.locator('.adim-listesi li.iyi').count() == 3 and yazi('[data-eylem="akis-kapat"] >> nth=1') == 'Tamam')
        g('14-yeni-yer-sonuc')
        kapat_alt()
        kontrol('Bugün: üç adım tuttu', all('Bugün tuttu' in satir(t) and kutu(t) == 1 for t in ('sayma', 'ayniYer', 'yeniYer')))
        kontrol('Bugünkü üç adım bitti, Alıştırma yap', 'Bugünkü üç adım bitti.' in yazi('[data-kart="hafiza"]') and yazi('[data-kart="hafiza"] .btn') == 'Alıştırma yap')
        kontrol('Oturum numarası üç kayıtta aynı', len({x['oturum'] for x in kayitlar()[-3:]}) == 1)
        g('15-bugun-hafiza-bitti')

        print('6) İkinci gün: geçersiz yer, kaçırma, yarıda bırakıp devam')
        ertesi_gun()
        kontrol('Tarih 18 Aralık', yazi('#tarih') == '18 Aralık, Cuma', yazi('#tarih'))
        kontrol('Dünkü seriler sürüyor', all(kutu(t) == 1 and 'Bugün' not in satir(t) for t in ('sayma', 'ayniYer', 'yeniYer')))
        kontrol('Odak: dün dolu, bugün boş', 'tamam' in nokta()[-2] and 'tamam' not in nokta()[-1] and 'Bugün henüz yapılmadı.' in yazi('[data-kart="odak"]'))
        odak_oturumu('bir anahtar', [30000])
        kapat_alt()
        dugme('hafiza-ac').click()
        s.fill('#yer', 'komodinin ÜSTÜ')
        kontrol('Dün bakılan yer uyarısı', s.locator('#yerUyari').is_visible() and '17 Aralık günü' in yazi('#yerUyari'), yazi('#yerUyari'))
        s.fill('#yer', 'balkon')
        kontrol('Yeni yer adımında bakılan yer de uyarır', s.locator('#yerUyari').is_visible() and '17 Aralık günü' in yazi('#yerUyari'))
        g('16-yer-uyarisi')
        s.fill('#yer', 'banyo rafı')
        kontrol('Başka yer: uyarı gider', s.locator('#yerUyari').is_hidden())
        adim(3, yer='pencerenin önü')
        r = kayitlar()[-1]
        kontrol('Az nesneli yer sayılmadı', 'az nesneli' in yazi('.sonuc h3') and 'en az 5' in yazi('.sonuc p') and r['gecersiz'] is True and r['sayildi'] is False)
        kontrol('Geçersizde: Kapat ve Başka yerle dene', dugme('sonraki-adim').count() == 0 and yazi('[data-eylem="bastan"]') == 'Başka yerle dene')
        g('17-az-nesneli')
        dugme('bastan').click()
        kontrol('Başka yerle dene: boş hazırlık', s.locator('#yer').is_visible() and s.input_value('#yer') == '')
        adim(6, kacirilan=1, yer='banyo rafı')
        kontrol('Kaçırınca tutmadı', yazi('.sonuc h3') == '1 nesne kaçırdın' and 'sıfırlandı' in yazi('.asama-kart'), yazi('.sonuc'))
        kontrol('Geçersizden sonraki deneme sayıldı', kayitlar()[-1]['sayildi'] is True and kayitlar()[-1]['gercek'] == 7)
        dugme('sonraki-adim').click()
        adim(5)
        kontrol('Aynı yer 2/3: yarın da tutarsa', 'Yarın da tutarsa 1 nesne artar.' in yazi('.asama-kart') and kayitlar()[-1]['yerdeki'] == 7, yazi('.asama-kart'))
        s.locator('#ekran .ekran-alt .ikincil').click()  # Bugünlük bitir
        kontrol('Bugün: sayma tutmadı, aynı yer 2 gün', 'Bugün tutmadı' in satir('sayma') and kutu('sayma') == 0 and 'Bugün tuttu' in satir('ayniYer') and kutu('ayniYer') == 2)
        kontrol('1 adım kaldı, Devam et', 'Bugün 1 adım kaldı.' in yazi('[data-kart="hafiza"]') and yazi('[data-kart="hafiza"] .btn') == 'Devam et: Yeni yerde konum')
        s.evaluate("document.querySelector('[data-kart=hafiza]').scrollIntoView()")
        g('18-bugun-devam')
        s.evaluate('window.scrollTo(0, 0)')
        dugme('hafiza-ac').click()
        kontrol('Devam: doğrudan 3. adım', 'simdi' in (s.locator('.adim-listesi li >> nth=2').get_attribute('class') or '') and 'banyo rafı' in yazi('.yonerge'))
        adim(3, yer='çantanın içi')
        kontrol('Yeni yer 2/3', 'Yarın da tutarsa 1 nesne artar.' in yazi('.asama-kart'))
        kapat_alt()
        kontrol('İkinci gün bitti', 'Bugünkü üç adım bitti.' in yazi('[data-kart="hafiza"]'))

        print('7) Üçüncü gün: aşama geçişi')
        ertesi_gun()
        odak_oturumu('bir yaprak')
        kontrol('Odak son 7 gün: 3/7', '3/7 gün tamamlandı' in yazi('.asama-kart'))
        kapat_alt()
        dugme('hafiza-ac').click()
        adim(5, yer='bir tepsi')
        kontrol('Sayma yeniden 1/3', '2 gün daha' in yazi('.asama-kart'))
        dugme('sonraki-adim').click()
        adim(5)
        kontrol('Aynı yer: Aşama 1 geçildi, 6 nesnenin yeri', 'Aşama 1 geçildi!' in yazi('.asama-kart') and 'Aşama 2: 6 nesnenin yeri' in yazi('.asama-kart'), yazi('.asama-kart'))
        g('19-asama-gecti')
        dugme('sonraki-adim').click()
        adim(3, yer='kalemliğin içi')
        kontrol('Yeni yer: Aşama 2: 4 nesnenin yeri', 'Aşama 1 geçildi!' in yazi('.asama-kart') and 'Aşama 2: 4 nesnenin yeri' in yazi('.asama-kart'))
        kapat_alt()
        kontrol('Kart: aşamalar ve geçildi rozeti', 'Aşama 2/16 · 6 nesnenin yeri' in satir('ayniYer') and 'Aşama geçildi' in satir('ayniYer')
                and 'Aşama 2/18 · 4 nesnenin yeri' in satir('yeniYer') and 'Aşama 1/16 · 5 nesne' in satir('sayma') and kutu('sayma') == 1)
        g('20-bugun-asama2')

        print('8) Dördüncü gün: gerekenden az nesne, baştan başlama, yarıda kalan bakış')
        ertesi_gun()
        dugme('hafiza-ac').click()
        kontrol('Yer, aynı yer adımına da yetmeli: en az 6', 'en az 6 nesne' in yazi('#ekran .ipucu'), yazi('#ekran .ipucu'))
        adim(5, yer='bir sehpanın üstü')
        kontrol('Sayma tuttu (5 nesne)', yazi('.sonuc h3') == 'Hepsi doğru')
        s.locator('#ekran .ekran-alt .ikincil').click()
        kontrol('2 adım kaldı', 'Bugün 2 adım kaldı.' in yazi('[data-kart="hafiza"]') and yazi('[data-kart="hafiza"] .btn') == 'Devam et: Aynı yerde konum')
        dugme('hafiza-ac').click()
        kontrol('Devam: aynı yer ve baştan başla seçeneği', yazi('.yer-kutu b') == 'bir sehpanın üstü' and dugme('bastan').is_visible())
        s.evaluate("document.querySelector('#ekran .ekran-govde').scrollTop = 99999")
        g('21-devam-ayni-yer')
        adim(6)
        r = kayitlar()[-1]
        kontrol('5 nesneli yerde 6 nesnenin yeri sayılmaz', 'az nesneli' in yazi('.sonuc h3') and 'Orada 5 nesne var' in yazi('.sonuc p') and r['gecersiz'] and not r['sayildi'], yazi('.sonuc'))
        g('22-ayni-yer-gecersiz')
        s.locator('#ekran .ekran-alt .ikincil').click()
        kontrol('Aynı yer hâlâ bekliyor', 'Bugün' not in satir('ayniYer') and yazi('[data-kart="hafiza"] .btn') == 'Devam et: Aynı yerde konum')
        dugme('hafiza-ac').click()
        dugme('bastan').click()
        kontrol('Baştan: sayma alıştırma olur', 'Alıştırma' in yazi('.adim-listesi li >> nth=0') and 'alıştırma olarak' in yazi('#ekran .not'))
        once = len(kayitlar())
        s.fill('#yer', 'mutfak masası')
        dugme('adim-basla').click()
        s.clock.run_for(5000)
        s.evaluate('window.kabukArkaPlan()')
        kontrol('Bakışta çıkınca iptal, kayıt yok', s.locator('#yer').is_visible() and len(kayitlar()) == once and 'Bakış sürerken' in yazi('#tost'))
        kontrol('Ekran açık tutma bırakıldı', kopru()[-1] == ['ekranAcik', False], kopru()[-3:])
        adim(7)
        kontrol('Sayma alıştırması', 'Alıştırma' in yazi('.asama-kart') and kayitlar()[-1]['sayildi'] is False)
        dugme('sonraki-adim').click()
        adim(6)
        kontrol('Aynı yer bugün sayıldı (7 nesneli yer)', kayitlar()[-1]['sayildi'] and kayitlar()[-1]['yerdeki'] == 7 and yazi('.sonuc h3') == 'Hepsi doğru')
        dugme('sonraki-adim').click()
        adim(3, yer='bir dolap rafı')
        kontrol('Yeni yer: 3/4 nesne, tutmadı', yazi('.sonuc h3') == '3/4 nesne' and 'en az 4 nesnenin yerini' in yazi('.sonuc p') and 'sıfırlandı' in yazi('.asama-kart'), yazi('.sonuc'))
        g('23-yeni-yer-eksik')
        kapat_alt()

        print('9) Geri tuşu')
        kontrol('Ana sayfada geri: uygulama arka plana', s.evaluate('window.kabukGeri()') is False)
        s.locator('[data-sekme="kayitlar"]').click()
        kontrol('Kayıtlarda geri: Bugün', s.evaluate('window.kabukGeri()') is True and s.locator('#sayfa-bugun').is_visible())
        dugme('hafiza-ac').click()
        kontrol('Hazırlıkta geri: kapanır', s.evaluate('window.kabukGeri()') is True and s.locator('#ekran').is_hidden())
        once = len(kayitlar())
        dugme('hafiza-ac').click()
        s.fill('#yer', 'bir alet kutusu')
        dugme('adim-basla').click()
        s.clock.run_for(4000)
        kontrol('Bakışta geri: adımın başına döner', s.evaluate('window.kabukGeri()') is True and s.locator('#yer').is_visible() and 'Bakış yarıda' in yazi('#tost'))
        adim(3, kacirilan=1, kaydet=False)
        kontrol('Kontrolde geri: sorar', s.evaluate('window.kabukGeri()') is True and s.locator('#diyalog').is_visible())
        g('24-kaydetmeden-kapat')
        kontrol('İkinci geri: soru kapanır, ekran kalır', s.evaluate('window.kabukGeri()') is True and s.locator('#diyalog').is_hidden() and s.locator('#kontrolOzet').is_visible())
        s.locator('[data-eylem="akis-kapat"]').first.click()
        dugme('diyalog-tamam').click()
        kontrol('Kapat: kayıt eklenmedi', s.locator('#ekran').is_hidden() and len(kayitlar()) == once)
        dugme('odak-ac').click()
        s.fill('#nesne', 'bir mum')
        dugme('odak-basla').click()
        s.clock.run_for(6000)
        kontrol('Oturumda geri tuşu kapatmaz', s.evaluate('window.kabukGeri()') is True and s.locator('#karanlik').is_visible())
        s.locator('#bitir').dispatch_event('pointerdown')
        s.clock.run_for(1600)
        kapat_alt()
        kontrol('Odak: bugün yarıda kaldı, yarım nokta', 'Bugün yarıda kaldı.' in yazi('[data-kart="odak"]') and 'yarim' in nokta()[-1], nokta())
        g('25-bugun-odak-yarim')

        print('10) Kayıtlar')
        s.locator('[data-sekme="kayitlar"]').click()
        kontrol('Odak özeti: 3 gün, ortalama 1,3 kayma', '3 gün tamamlandı · son 7 günde ortalama 1,3 kayma' in yazi('.ozet-kart.odak'), yazi('.ozet-kart.odak'))
        kontrol('Hafıza özeti', 'Nesne sayma: Aşama 1/16 · 5 nesne' in yazi('[data-ozet="sayma"]') and 'Aşama 2/16 · 6 nesnenin yeri' in yazi('[data-ozet="ayniYer"]')
                and 'Aşama 2/18 · 4 nesnenin yeri' in yazi('[data-ozet="yeniYer"]'), yazi('.ozet-kart.hafiza'))
        kontrol('10 farklı yer', yazi('[data-ozet="yer"]') == '10 farklı yerde çalıştın', yazi('[data-ozet="yer"]'))
        kontrol('Gün başlıkları', yazi('.gun-baslik >> nth=0') == 'Bugün · 20 Aralık, Pazar' and s.locator('.gun-baslik').count() == 4)
        kontrol('Bütün kayıtlar listede', s.locator('.kayit').count() == len(kayitlar()))
        kontrol('İki deneme sayılmadı', s.locator('.rozet.uyari').count() == 2)
        kontrol('Aynı yer geçersiz satırı', any('yerde 5 nesne' in x for x in s.locator('.kayit.hafiza .kayit-alt').all_inner_texts()))
        g('26-kayitlar')
        s.locator('.kayit details summary').first.click()
        kontrol('Yazı görünür ve paylaşılabilir', 'altıgen' in yazi('.kayit .yazi-metin'))
        s.locator('.kayit [data-eylem="yazi-paylas"]').click()
        kontrol('Kayıtlardan paylaşıldı', [x for x in kopru() if x[0] == 'paylas'][-1][1].startswith('bir kalem'))
        s.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
        g('27-kayitlar-alt')

        print('11) Ayarlar')
        s.locator('[data-sekme="ayarlar"]').click()
        kontrol('Sürüm yazısı', yazi('.surum') == 'Odak 1.0.7 · SRA Atölye')
        kontrol('Merdivende şimdiki aşama', 'Şimdi: Aşama 2/16 · 6 nesnenin yeri' in yazi('[data-merdiven="ayniYer"]'), yazi('[data-merdiven="ayniYer"]'))
        kontrol('Yenilikler: Sürüm 1.0', 'Sürüm 1.0' in yazi('.yenilikler') and 'İlk sürüm.' in yazi('.yenilikler'))
        g('28-ayarlar')
        s.select_option('#asama-sayma', '2')
        s.locator('[data-eylem="asama-ayarla"][data-tur="sayma"]').click()
        kontrol('Aşama sorusu', 'Nesne sayma: Aşama 3 olsun mu?' in yazi('#diyalog') and '7 nesne' in yazi('#diyalog'))
        g('29-asama-diyalog')
        dugme('diyalog-tamam').click()
        kontrol('Nesne sayma Aşama 3', durum('sayma')['asama'] == 2 and 'Şimdi: Aşama 3/16 · 7 nesne' in yazi('[data-merdiven="sayma"]'))
        s.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
        g('30-ayarlar-alt')
        s.evaluate('window.scrollTo(0, 0)')
        s.locator('.anahtar-satir >> nth=0').click()
        kontrol('Zil kapandı ve kaydedildi', s.evaluate("JSON.parse(localStorage.getItem('odak.v1')).ayar.ses") is False)
        s.locator('[data-sekme="bugun"]').click()
        kontrol('Bugün: sayma Aşama 3/16 · 7 nesne', 'Aşama 3/16 · 7 nesne' in satir('sayma'))
        dugme('hafiza-ac').click()
        kontrol('Hazırlık en az 7 nesne ister', 'en az 7 nesne' in yazi('#ekran .ipucu'))
        s.locator('[data-eylem="akis-kapat"]').first.click()

        print('12) Kalıcılık')
        s.reload()
        s.clock.run_for(300)
        kontrol('Yeniden açılınca aşamalar duruyor', [durum(t)['asama'] for t in ('sayma', 'ayniYer', 'yeniYer')] == [2, 1, 1])
        kontrol('Yazı duruyor', any('altıgen' in (x.get('yazi') or '') for x in kayitlar()))

        print('13) Bütün kayıtları silme')
        s.locator('[data-sekme="ayarlar"]').click()
        dugme('hepsini-sil').click()
        dugme('diyalog-iptal').click()
        kontrol('Vazgeçince silinmedi', len(kayitlar()) > 0)
        dugme('hepsini-sil').click()
        dugme('diyalog-tamam').click()
        kontrol('Silindi, zil ayarı korundu', len(kayitlar()) == 0 and s.evaluate('UYGULAMA.veri().ayar.ses') is False)
        s.locator('[data-sekme="bugun"]').click()
        kontrol('Bugün baştan', 'Aşama 1/16 · 5 nesne' in satir('sayma') and '0/7 gün tamamlandı' in yazi('[data-kart="odak"]'))

        tarayici.close()
    srv.shutdown()
    print()
    if hatalar:
        print('Sayfa hataları:')
        for h in hatalar:
            print('  ' + h)
    basarisiz = [a for a, k in kontroller if not k]
    print(f'{len(kontroller) - len(basarisiz)}/{len(kontroller)} kontrol geçti.')
    print('Ekran görüntüleri: ' + CIKTI)
    sys.exit(1 if basarisiz or hatalar else 0)


if __name__ == '__main__':
    main()
