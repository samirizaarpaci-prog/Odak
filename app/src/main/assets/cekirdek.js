/*
 * Kurallar: 10 dakikalık odaklanma, kısa süreli hafıza merdivenleri, üç gün kuralı, öneriler, ölçüler.
 * Ekrana dokunmaz; tarayıcıda window.CEKIRDEK, Node'da require ile kullanılır (node test/cekirdek_test.js).
 *
 * Aşama kuralları (Beceri Gelişim Sistemi):
 *  - Kolaydan zora; aşama atlanmaz.
 *  - Bir aşama üç gün üst üste tutunca sıradakine geçilir: 1 nesne artar.
 *  - Bir gün tutmazsa ya da bir gün yapılmazsa o adımın sayacı sıfırlanır.
 *  - Günün yalnızca ilk geçerli denemesi sayılır; sonrakiler alıştırmadır.
 * Odaklanmanın aşaması yoktur: her gün 10 dakika. Son 7 gün ve aklın kaç kez kaydığı tutulur.
 */
(function (kok) {
  'use strict';

  const GEREKEN_GUN = 3;
  const ODAK_DAKIKA = 10;
  const BAKIS_SN = 20;

  function merdiven(ilk, son) {
    const a = [];
    for (let n = ilk; n <= son; n++) a.push({ no: a.length + 1, nesne: n });
    return a;
  }

  /** Kısa süreli hafıza: bir oturumda bu sırayla yapılan üç adım, her birinin kendi merdiveni. */
  const HAFIZA = ['sayma', 'ayniYer', 'yeniYer'];
  const EGZERSIZLER = {
    sayma: { ad: 'Nesne sayma', asamalar: merdiven(5, 20) },
    ayniYer: { ad: 'Aynı yerde konum', asamalar: merdiven(5, 20) },
    yeniYer: { ad: 'Yeni yerde konum', asamalar: merdiven(3, 20) },
  };

  /** Aşamanın istediği nesne sayısı. */
  function hedef(tur, asama) {
    const l = EGZERSIZLER[tur].asamalar;
    return l[Math.max(0, Math.min(l.length - 1, asama | 0))].nesne;
  }

  /** kisa: seçim kutusu gibi dar yerler için "yeri" kelimesi düşer. */
  function asamaYazisi(tur, i, kisa) {
    const n = hedef(tur, i);
    return tur === 'sayma' || kisa ? n + ' nesne' : n + ' nesnenin yeri';
  }

  // ───────────── Tarih ─────────────

  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const iki = n => (n < 10 ? '0' : '') + n;

  /** Yerel takvime göre 'YYYY-AA-GG'. */
  function gunAnahtari(t) {
    const d = t instanceof Date ? t : new Date(t == null ? Date.now() : t);
    return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate());
  }
  /** Gün anahtarını o günün öğlesine çevirir (yaz saati kaymalarından etkilenmesin). */
  function gunTarih(gun) {
    const [y, m, d] = gun.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  }
  function gunKaydir(gun, n) {
    const d = gunTarih(gun);
    d.setDate(d.getDate() + n);
    return gunAnahtari(d);
  }
  /** b − a, gün olarak. */
  function gunFarki(a, b) {
    return Math.round((gunTarih(b) - gunTarih(a)) / 86400000);
  }
  /** 0 Pazar … 6 Cumartesi */
  function haftaGunu(gun) {
    return gunTarih(gun).getDay();
  }
  function tarihYazisi(gun) {
    const d = gunTarih(gun);
    return d.getDate() + ' ' + AYLAR[d.getMonth()] + ', ' + GUNLER[d.getDay()];
  }
  function sureYazisi(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + ' sn';
    const dk = Math.floor(s / 60), sn = s % 60;
    return sn ? dk + ' dk ' + sn + ' sn' : dk + ' dk';
  }
  /** 3.25 → "3,3" */
  function ondalik(x) {
    return (Math.round(x * 10) / 10).toString().replace('.', ',');
  }

  // ───────────── Aşama durumu ─────────────

  function sirala(a, b) {
    if (a.gun !== b.gun) return a.gun < b.gun ? -1 : 1;
    return (a.zaman || 0) - (b.zaman || 0);
  }

  /**
   * Bir hafıza adımının durumunu kayıtları baştan sona oynatarak bulur.
   * Kayıt: { tur, gun, zaman, sayildi, basarili, gecersiz? }  ·  Elle aşama: { tur, olay: 'asama', asama, gun, zaman }
   * Dönen: asama (0'dan), seri (0–2), tamam (son aşama geçildi mi), gecisler, bugünün bilgileri.
   */
  function durum(kayitlar, tur, bugun) {
    const son = EGZERSIZLER[tur].asamalar.length - 1;
    const olaylar = kayitlar
      .filter(k => k.tur === tur && (k.olay === 'asama' || (!k.olay && k.sayildi)))
      .sort(sirala);
    let asama = 0, seri = 0, sonGun = null, tamam = false;
    const gecisler = [];
    for (const k of olaylar) {
      if (k.olay === 'asama') {
        asama = Math.max(0, Math.min(son, k.asama | 0));
        seri = 0;
        sonGun = null;
        tamam = false;
        continue;
      }
      if (sonGun && gunFarki(sonGun, k.gun) > 1) seri = 0; // arada yapılmayan gün var
      seri = k.basarili ? seri + 1 : 0;
      sonGun = k.gun;
      if (seri >= GEREKEN_GUN) {
        gecisler.push({ asama, gun: k.gun });
        if (asama < son) asama++;
        else tamam = true;
        seri = 0;
      }
    }
    if (sonGun && bugun && gunFarki(sonGun, bugun) > 1) seri = 0; // dün yapılmadıysa zincir koptu
    const bugunku = bugun ? kayitlar.filter(k => k.tur === tur && !k.olay && k.gun === bugun) : [];
    const sonGecis = gecisler[gecisler.length - 1];
    return {
      asama,
      seri,
      tamam,
      gecisler,
      sonGun,
      bugunSayilan: bugunku.find(k => k.sayildi) || null,
      bugunDeneme: bugunku.length,
      bugunGecti: !!(sonGecis && bugun && sonGecis.gun === bugun),
      calisilanGun: new Set(kayitlar.filter(k => k.tur === tur && !k.olay && !k.gecersiz).map(k => k.gun)).size,
    };
  }

  /** Bugün bu egzersizden sayılan bir deneme yapılmadıysa yeni (geçerli) deneme sayılır. */
  function sayilirMi(kayitlar, tur, bugun) {
    return !kayitlar.some(k => k.tur === tur && !k.olay && k.gun === bugun && k.sayildi);
  }

  /** Bugün sayılan denemesi olmayan ilk hafıza adımı; üçü de yapıldıysa null. */
  function siradakiAdim(kayitlar, bugun) {
    return HAFIZA.find(t => sayilirMi(kayitlar, t, bugun)) || null;
  }

  /**
   * Odaklanma: aşama yok. Son 7 gün (bugün en sonda), her gün o günün sayılan oturumuna göre:
   * 'tamam' (10 dakika doldu), 'yarim' (erken bitti ya da uygulamadan çıkıldı), null (yapılmadı).
   */
  function odakDurum(kayitlar, bugun) {
    const odak = kayitlar.filter(k => k.tur === 'odak' && !k.olay);
    const gunluk = new Map();
    for (const k of odak.filter(x => x.sayildi).sort(sirala)) if (!gunluk.has(k.gun)) gunluk.set(k.gun, k);
    const son7 = [];
    for (let i = 6; i >= 0; i--) {
      const g = gunKaydir(bugun, -i);
      const k = gunluk.get(g);
      son7.push({ gun: g, durum: k ? (k.basarili ? 'tamam' : 'yarim') : null });
    }
    const kaymalar = son7.map(x => gunluk.get(x.gun)).filter(k => k && k.basarili).map(k => k.kayma | 0);
    const bugunku = odak.filter(k => k.gun === bugun);
    return {
      son7,
      son7Tamam: son7.filter(x => x.durum === 'tamam').length,
      ortalamaKayma7: kaymalar.length ? kaymalar.reduce((a, b) => a + b, 0) / kaymalar.length : null,
      bugunSayilan: bugunku.find(k => k.sayildi) || null,
      bugunDeneme: bugunku.length,
      tamamGun: [...gunluk.values()].filter(k => k.basarili).length,
      calisilanGun: new Set(odak.map(k => k.gun)).size,
    };
  }

  // ───────────── Ölçüler ─────────────

  /** Odak oturumu: dokunuşlar başlangıçtan beri geçen milisaniye. Aradaki en uzun kesintisiz süre de bulunur. */
  function odakOzet(sureMs, dokunuslar) {
    const t = (dokunuslar || []).filter(x => x >= 0 && x <= sureMs).sort((a, b) => a - b);
    let onceki = 0, enUzun = 0;
    for (const x of t) {
      enUzun = Math.max(enUzun, x - onceki);
      onceki = x;
    }
    enUzun = Math.max(enUzun, sureMs - onceki);
    return { kayma: t.length, enUzunMs: enUzun, ortalamaMs: Math.round(sureMs / (t.length + 1)) };
  }

  /**
   * Nesne sayma: yerdeki bütün nesneler söylenmeli. Orada olan = doğru söylenen + kaçırılan.
   * Yerde aşamanın istediğinden az nesne varsa deneme sayılmaz (gecerli: false).
   */
  function saymaSonuc(sayilan, kacirilan, yanlis, hedefN) {
    sayilan = Math.max(0, sayilan | 0);
    kacirilan = Math.max(0, kacirilan | 0);
    yanlis = Math.max(0, Math.min(sayilan, yanlis | 0));
    const dogru = sayilan - yanlis;
    const gercek = dogru + kacirilan;
    const gecerli = gercek >= hedefN;
    return { sayilan, kacirilan, yanlis, dogru, gercek, gecerli, basarili: gecerli && kacirilan === 0 && yanlis === 0 };
  }

  /**
   * Konum hatırlama: en az hedef kadar nesne yeriyle doğru söylenmeli, hiç yanlış yer olmamalı.
   * yerdeki: o yerdeki nesne sayısı (aynı yerde konum için saymadan bilinir); hedeften azsa deneme sayılmaz.
   */
  function konumSonuc(sayilan, yanlis, hedefN, yerdeki) {
    sayilan = Math.max(0, sayilan | 0);
    yanlis = Math.max(0, Math.min(sayilan, yanlis | 0));
    const dogru = sayilan - yanlis;
    const gecerli = yerdeki == null || yerdeki >= hedefN;
    return { sayilan, yanlis, dogru, gecerli, basarili: gecerli && yanlis === 0 && dogru >= hedefN };
  }

  // ───────────── Öneriler ─────────────

  const NESNELER = [
    'bir kalem', 'bir çay bardağı', 'bir anahtar', 'bir taş', 'bir yaprak', 'bir elma', 'kendi elin', 'bir tespih',
    'bir kol saati', 'bir mum', 'bir fincan', 'bir kaşık', 'bir düğme', 'bir ayakkabı', 'bir saksı çiçeği', 'bir silgi',
    'bir makas', 'bir tarak', 'bir su şişesi', 'bir portakal', 'bir ceviz', 'bir dilim ekmek', 'bir havlu', 'bir kapı kolu',
    'bir kibrit kutusu', 'bir ataş', 'bir defter', 'bir gözlük', 'bir cüzdan', 'bir çorap', 'bir yastık', 'bir halı deseni',
    'bir duvar saati', 'bir tabak', 'bir soğan', 'bir kalıp sabun', 'bir mandal', 'bir pencere', 'bir bulut', 'bir ağaç',
  ];

  const YERLER = {
    kucuk: [
      'bir çekmecenin içi', 'çantanın içi', 'pencerenin önü', 'banyo rafı', 'komodinin üstü', 'bir tepsi',
      'kalemliğin içi', 'ayakkabılığın bir rafı', 'bir alet kutusu', 'bir sehpanın üstü', 'bir dolap rafı',
      'kafede masanın üstü', 'bir dükkân vitrininin köşesi', 'bir park bankı ve çevresi',
    ],
    orta: [
      'mutfak tezgâhı', 'çalışma masası', 'buzdolabının bir rafı', 'televizyon ünitesi', 'yemekten sonra sofra',
      'lavabonun çevresi', 'bir dükkân vitrininin rafı', 'balkon', 'mutfak masası', 'bir gardırobun içi',
      'kitaplığın üstü', 'bir market rafının bir bölümü', 'kütüphanede bir masa', 'bir kafenin tezgâhı',
    ],
    buyuk: [
      'odanın bir duvarı', 'mutfağın bir köşesi', 'bir market rafı', 'bir dükkân vitrini', 'salonun bir köşesi',
      'bir masa ve çevresi', 'giriş holü', 'bir oda', 'bir avlu', 'bir bekleme salonu', 'bir park köşesi', 'bir sokak köşesi',
    ],
  };

  function normal(s) {
    return String(s || '').toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
  }
  /** Gereken nesne sayısına göre yerin büyüklüğü. */
  function yerBoyu(n) {
    return n <= 8 ? 'kucuk' : n <= 14 ? 'orta' : 'buyuk';
  }
  function karistir(dizi, rastgele) {
    const d = dizi.slice();
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(rastgele() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }
  const hafizaKaydi = k => !k.olay && HAFIZA.includes(k.tur) && k.yer;

  /** n nesneye uyan büyüklükte, son 7 günde bakılmamış yer önerileri. haric: bugün zaten kullanılan yer. */
  function yerOner(kayitlar, n, bugun, adet, rastgele, haric) {
    adet = adet || 3;
    rastgele = rastgele || Math.random;
    const yakin = new Set(kayitlar
      .filter(k => hafizaKaydi(k) && bugun && gunFarki(k.gun, bugun) <= 7)
      .map(k => normal(k.yer)));
    if (haric) yakin.add(normal(haric));
    const hepsi = YERLER[yerBoyu(n)].filter(y => !haric || normal(y) !== normal(haric));
    const aday = hepsi.filter(y => !yakin.has(normal(y)));
    return karistir(aday.length >= adet ? aday : hepsi, rastgele).slice(0, adet);
  }

  /** Bu yere son 7 günde (bugün dahil) bakıldıysa o günü verir; tanıdık yer hafızadan sayılır. */
  function yerTekrar(kayitlar, yer, bugun, gunSiniri) {
    gunSiniri = gunSiniri == null ? 7 : gunSiniri;
    const n = normal(yer);
    if (!n) return null;
    let bulunan = null;
    for (const k of kayitlar) {
      if (!hafizaKaydi(k) || normal(k.yer) !== n) continue;
      const f = gunFarki(k.gun, bugun);
      if (f >= 0 && f <= gunSiniri && (!bulunan || k.gun > bulunan)) bulunan = k.gun;
    }
    return bulunan;
  }

  /** Bugüne kadar hafıza çalışması yapılan farklı yer sayısı. */
  function farkliYer(kayitlar) {
    return new Set(kayitlar.filter(hafizaKaydi).map(k => normal(k.yer))).size;
  }

  /** Son 10 oturumda bakılmamış bir nesne. */
  function nesneOner(kayitlar, rastgele) {
    rastgele = rastgele || Math.random;
    const son = kayitlar.filter(k => k.tur === 'odak' && k.nesne).slice(-10).map(k => normal(k.nesne));
    const aday = NESNELER.filter(x => !son.includes(normal(x)));
    const havuz = aday.length ? aday : NESNELER;
    return havuz[Math.floor(rastgele() * havuz.length)];
  }

  const CEKIRDEK = {
    GEREKEN_GUN, ODAK_DAKIKA, BAKIS_SN, HAFIZA, EGZERSIZLER, NESNELER, YERLER,
    hedef, asamaYazisi, gunAnahtari, gunKaydir, gunFarki, haftaGunu, tarihYazisi, sureYazisi, ondalik,
    durum, sayilirMi, siradakiAdim, odakDurum, odakOzet, saymaSonuc, konumSonuc,
    normal, yerBoyu, yerOner, yerTekrar, farkliYer, nesneOner,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CEKIRDEK;
  else kok.CEKIRDEK = CEKIRDEK;
})(typeof window !== 'undefined' ? window : this);
