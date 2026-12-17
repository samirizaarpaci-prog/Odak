// Kuralların denemesi: node test/cekirdek_test.js
'use strict';
const assert = require('assert');
const C = require('../app/src/main/assets/cekirdek.js');

let gecen = 0;
function dene(ad, f) {
  try {
    f();
    gecen++;
    console.log('  TAMAM ' + ad);
  } catch (e) {
    console.log('  HATA  ' + ad + '\n        ' + e.message);
    process.exitCode = 1;
  }
}

let sira = 0;
const kayit = (tur, gun, basarili, ek) => Object.assign({ tur, gun, zaman: ++sira, sayildi: true, basarili }, ek || {});
const olayAsama = (tur, gun, asama) => ({ tur, gun, zaman: ++sira, olay: 'asama', asama });
const sabitRastgele = tohum => () => { tohum = (tohum * 9301 + 49297) % 233280; return tohum / 233280; };

console.log('Tarih');
dene('gün anahtarı ve kaydırma (ay ve yıl geçişi)', () => {
  assert.strictEqual(C.gunAnahtari(new Date(2026, 11, 17, 23, 59)), '2026-12-17');
  assert.strictEqual(C.gunKaydir('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(C.gunKaydir('2026-03-01', -1), '2026-02-28');
  assert.strictEqual(C.gunFarki('2026-12-30', '2027-01-02'), 3);
});
dene('tarih yazısı ve haftanın günü', () => {
  assert.strictEqual(C.tarihYazisi('2026-12-17'), '17 Aralık, Perşembe');
  assert.strictEqual(C.tarihYazisi('2027-01-04'), '4 Ocak, Pazartesi');
  assert.strictEqual(C.haftaGunu('2026-12-20'), 0);
  assert.strictEqual(C.haftaGunu('2026-12-17'), 4);
});
dene('süre ve ondalık yazısı', () => {
  assert.strictEqual(C.sureYazisi(45000), '45 sn');
  assert.strictEqual(C.sureYazisi(65000), '1 dk 5 sn');
  assert.strictEqual(C.sureYazisi(600000), '10 dk');
  assert.strictEqual(C.ondalik(3.25), '3,3');
  assert.strictEqual(C.ondalik(4), '4');
});

console.log('Merdivenler');
dene('sayma 5→20, aynı yer 5→20, yeni yer 3→20; her aşamada 1 nesne', () => {
  assert.deepStrictEqual(C.HAFIZA, ['sayma', 'ayniYer', 'yeniYer']);
  assert.strictEqual(C.EGZERSIZLER.sayma.asamalar.length, 16);
  assert.strictEqual(C.EGZERSIZLER.ayniYer.asamalar.length, 16);
  assert.strictEqual(C.EGZERSIZLER.yeniYer.asamalar.length, 18);
  assert.deepStrictEqual([C.hedef('sayma', 0), C.hedef('sayma', 1), C.hedef('sayma', 15)], [5, 6, 20]);
  assert.deepStrictEqual([C.hedef('yeniYer', 0), C.hedef('yeniYer', 17)], [3, 20]);
  assert.strictEqual(C.hedef('sayma', 99), 20);
  assert.strictEqual(C.ODAK_DAKIKA, 10);
  assert.strictEqual(C.BAKIS_SN, 20);
});
dene('aşama yazıları', () => {
  assert.strictEqual(C.asamaYazisi('sayma', 0), '5 nesne');
  assert.strictEqual(C.asamaYazisi('ayniYer', 2), '7 nesnenin yeri');
  assert.strictEqual(C.asamaYazisi('yeniYer', 0), '3 nesnenin yeri');
  assert.strictEqual(C.asamaYazisi('yeniYer', 0, true), '3 nesne');
});

console.log('Üç gün kuralı');
dene('boş başlangıç', () => {
  const d = C.durum([], 'sayma', '2026-12-17');
  assert.deepStrictEqual([d.asama, d.seri, d.tamam, d.bugunSayilan, d.calisilanGun], [0, 0, false, null, 0]);
});
dene('üç gün üst üste → 1 nesne artar, sayaç sıfır', () => {
  const k = [kayit('sayma', '2026-12-17', true), kayit('sayma', '2026-12-18', true)];
  let d = C.durum(k, 'sayma', '2026-12-18');
  assert.deepStrictEqual([d.asama, d.seri], [0, 2]);
  k.push(kayit('sayma', '2026-12-19', true));
  d = C.durum(k, 'sayma', '2026-12-19');
  assert.deepStrictEqual([d.asama, d.seri, d.bugunGecti, C.hedef('sayma', d.asama)], [1, 0, true, 6]);
  assert.deepStrictEqual(d.gecisler, [{ asama: 0, gun: '2026-12-19' }]);
  assert.strictEqual(C.durum(k, 'sayma', '2026-12-20').bugunGecti, false);
});
dene('tutmayan gün sayacı sıfırlar', () => {
  const k = [kayit('ayniYer', '2026-12-17', true), kayit('ayniYer', '2026-12-18', true), kayit('ayniYer', '2026-12-19', false),
    kayit('ayniYer', '2026-12-20', true)];
  assert.deepStrictEqual([C.durum(k, 'ayniYer', '2026-12-20').asama, C.durum(k, 'ayniYer', '2026-12-20').seri], [0, 1]);
});
dene('atlanan gün sayacı sıfırlar', () => {
  const k = [kayit('yeniYer', '2026-12-17', true), kayit('yeniYer', '2026-12-18', true), kayit('yeniYer', '2026-12-20', true)];
  assert.strictEqual(C.durum(k, 'yeniYer', '2026-12-20').seri, 1);
});
dene('dün yapılmadıysa bugün sayaç 0 görünür, dün yapıldıysa sürer', () => {
  const k = [kayit('sayma', '2026-12-17', true), kayit('sayma', '2026-12-18', true)];
  assert.strictEqual(C.durum(k, 'sayma', '2026-12-19').seri, 2);
  assert.strictEqual(C.durum(k, 'sayma', '2026-12-20').seri, 0);
});
dene('alıştırma ve geçersiz deneme aşamayı etkilemez', () => {
  const k = [kayit('sayma', '2026-12-17', true), kayit('sayma', '2026-12-17', false, { sayildi: false }),
    kayit('sayma', '2026-12-18', false, { sayildi: false, gecersiz: true }), kayit('sayma', '2026-12-18', true)];
  const d = C.durum(k, 'sayma', '2026-12-18');
  assert.deepStrictEqual([d.asama, d.seri, d.bugunDeneme, d.calisilanGun], [0, 2, 2, 2]);
  assert.strictEqual(d.bugunSayilan, k[3]);
});
dene('üç adım birbirini etkilemez', () => {
  const k = [kayit('sayma', '2026-12-17', true), kayit('ayniYer', '2026-12-17', false), kayit('yeniYer', '2026-12-17', true)];
  assert.deepStrictEqual(C.HAFIZA.map(t => C.durum(k, t, '2026-12-17').seri), [1, 0, 1]);
});
dene('elle aşama ayarı sayacı sıfırlar, sonra oradan devam edilir', () => {
  const k = [kayit('sayma', '2026-12-17', true), kayit('sayma', '2026-12-18', true), olayAsama('sayma', '2026-12-18', 3),
    kayit('sayma', '2026-12-19', true)];
  const d = C.durum(k, 'sayma', '2026-12-19');
  assert.deepStrictEqual([d.asama, d.seri], [3, 1]);
});
dene('son aşama: geçince bakım, aşama yerinde kalır', () => {
  const k = [olayAsama('yeniYer', '2026-12-16', 17)];
  ['2026-12-17', '2026-12-18', '2026-12-19'].forEach(g => k.push(kayit('yeniYer', g, true)));
  let d = C.durum(k, 'yeniYer', '2026-12-19');
  assert.deepStrictEqual([d.asama, d.tamam, d.seri, d.bugunGecti], [17, true, 0, true]);
  ['2026-12-20', '2026-12-21', '2026-12-22'].forEach(g => k.push(kayit('yeniYer', g, true)));
  d = C.durum(k, 'yeniYer', '2026-12-22');
  assert.deepStrictEqual([d.asama, d.tamam, d.gecisler.length], [17, true, 2]);
});
dene('kayıt sırası karışık olsa da gün sırasıyla oynatılır', () => {
  const k = [kayit('sayma', '2026-12-19', true), kayit('sayma', '2026-12-17', true), kayit('sayma', '2026-12-18', true)];
  assert.strictEqual(C.durum(k, 'sayma', '2026-12-19').asama, 1);
});
dene('günün ilk denemesi sayılır; sıradaki adım', () => {
  const k = [kayit('sayma', '2026-12-17', false), olayAsama('sayma', '2026-12-17', 2)];
  assert.strictEqual(C.sayilirMi(k, 'sayma', '2026-12-17'), false);
  assert.strictEqual(C.sayilirMi(k, 'sayma', '2026-12-18'), true);
  assert.strictEqual(C.siradakiAdim(k, '2026-12-17'), 'ayniYer');
  assert.strictEqual(C.siradakiAdim([], '2026-12-17'), 'sayma');
  k.push(kayit('ayniYer', '2026-12-17', true), kayit('yeniYer', '2026-12-17', true));
  assert.strictEqual(C.siradakiAdim(k, '2026-12-17'), null);
});

console.log('Odaklanma');
dene('kayma sayısı ve en uzun kesintisiz süre', () => {
  assert.deepStrictEqual(C.odakOzet(60000, [25000, 10000, 50000]), { kayma: 3, enUzunMs: 25000, ortalamaMs: 15000 });
  assert.deepStrictEqual(C.odakOzet(600000, []), { kayma: 0, enUzunMs: 600000, ortalamaMs: 600000 });
  assert.strictEqual(C.odakOzet(30000, [-5, 31000, 1000]).kayma, 1);
});
dene('son 7 gün: tamam, yarım, yapılmadı; alıştırma sayılmaz', () => {
  const k = [
    kayit('odak', '2026-12-10', true, { kayma: 9 }), // 7 günün dışında
    kayit('odak', '2026-12-12', true, { kayma: 6 }),
    kayit('odak', '2026-12-14', false, { kayma: 1 }),
    kayit('odak', '2026-12-16', true, { kayma: 2 }),
    kayit('odak', '2026-12-16', false, { sayildi: false, kayma: 0 }),
    kayit('odak', '2026-12-17', true, { kayma: 4 }),
  ];
  const d = C.odakDurum(k, '2026-12-17');
  assert.deepStrictEqual(d.son7.map(x => x.gun), ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  assert.deepStrictEqual(d.son7.map(x => x.durum), [null, 'tamam', null, 'yarim', null, 'tamam', 'tamam']);
  assert.strictEqual(d.son7Tamam, 3);
  assert.strictEqual(d.ortalamaKayma7, 4);
  assert.strictEqual(d.bugunSayilan, k[5]);
  assert.deepStrictEqual([d.bugunDeneme, d.tamamGun, d.calisilanGun], [1, 4, 5]);
});
dene('boş odak durumu', () => {
  const d = C.odakDurum([], '2026-12-17');
  assert.deepStrictEqual([d.son7Tamam, d.ortalamaKayma7, d.bugunSayilan, d.tamamGun], [0, null, null, 0]);
  assert.strictEqual(d.son7.length, 7);
});

console.log('Sonuçlar');
dene('sayma: hepsi doğru', () => {
  assert.deepStrictEqual(C.saymaSonuc(7, 0, 0, 5),
    { sayilan: 7, kacirilan: 0, yanlis: 0, dogru: 7, gercek: 7, gecerli: true, basarili: true });
});
dene('sayma: kaçırılan ve yanlış', () => {
  const s = C.saymaSonuc(8, 2, 1, 6);
  assert.deepStrictEqual([s.dogru, s.gercek, s.gecerli, s.basarili], [7, 9, true, false]);
});
dene('sayma: yerde hedeften az nesne varsa sayılmaz', () => {
  const s = C.saymaSonuc(4, 0, 0, 5);
  assert.deepStrictEqual([s.gercek, s.gecerli, s.basarili], [4, false, false]);
  assert.strictEqual(C.saymaSonuc(3, 2, 0, 5).gecerli, true);
});
dene('sayma: yanlış, söylenenden fazla olamaz', () => {
  assert.strictEqual(C.saymaSonuc(2, 0, 5, 5).yanlis, 2);
});
dene('konum: en az hedef kadar doğru ve hiç yanlış yok', () => {
  assert.deepStrictEqual(C.konumSonuc(5, 0, 5, 7), { sayilan: 5, yanlis: 0, dogru: 5, gecerli: true, basarili: true });
  assert.strictEqual(C.konumSonuc(6, 0, 5, null).basarili, true);
  assert.strictEqual(C.konumSonuc(6, 1, 5, null).basarili, false);
  assert.strictEqual(C.konumSonuc(4, 0, 5, null).basarili, false);
  assert.strictEqual(C.konumSonuc(3, 9, 3, null).yanlis, 3);
});
dene('konum: yerde hedeften az nesne varsa sayılmaz', () => {
  const s = C.konumSonuc(4, 0, 5, 4);
  assert.deepStrictEqual([s.gecerli, s.basarili], [false, false]);
});

console.log('Öneriler');
dene('Türkçe küçük harf', () => {
  assert.strictEqual(C.normal('  MUTFAK   TEZGÂHI '), 'mutfak tezgâhı');
  assert.strictEqual(C.normal('IŞIK'), 'ışık');
  assert.strictEqual(C.normal('İÇİ'), 'içi');
});
dene('yer önerisi nesne sayısına uyar, son 7 günü ve bugünkü yeri atlar', () => {
  assert.deepStrictEqual([C.yerBoyu(5), C.yerBoyu(8), C.yerBoyu(9), C.yerBoyu(14), C.yerBoyu(15)], ['kucuk', 'kucuk', 'orta', 'orta', 'buyuk']);
  const yakin = C.YERLER.kucuk.slice(0, 8).map((yer, i) => ({ tur: C.HAFIZA[i % 3], gun: '2026-12-1' + (i % 2), yer }));
  const o = C.yerOner(yakin, 5, '2026-12-12', 3, sabitRastgele(7));
  assert.strictEqual(o.length, 3);
  assert.strictEqual(new Set(o).size, 3);
  o.forEach(y => assert.ok(C.YERLER.kucuk.slice(8).includes(y), y));
  const eski = C.YERLER.kucuk.map(yer => ({ tur: 'sayma', gun: '2026-11-01', yer }));
  assert.strictEqual(C.yerOner(eski, 5, '2026-12-12', 3, sabitRastgele(3)).length, 3);
  const haric = C.YERLER.kucuk[0];
  for (let i = 1; i < 25; i++) assert.ok(!C.yerOner([], 3, '2026-12-12', 3, sabitRastgele(i), haric).includes(haric));
});
dene('aynı yer 7 gün içinde (büyük-küçük harf fark etmez, üç adımın hepsi)', () => {
  const k = [{ tur: 'yeniYer', gun: '2026-12-08', yer: 'Mutfak Tezgâhı' }, { tur: 'sayma', gun: '2026-12-01', yer: 'balkon' },
    { tur: 'odak', gun: '2026-12-11', nesne: 'bir kalem', yer: 'masa' }];
  assert.strictEqual(C.yerTekrar(k, 'mutfak tezgâhı', '2026-12-12'), '2026-12-08');
  assert.strictEqual(C.yerTekrar(k, 'balkon', '2026-12-12'), null);
  assert.strictEqual(C.yerTekrar(k, 'masa', '2026-12-12'), null);
  assert.strictEqual(C.yerTekrar(k, '', '2026-12-12'), null);
});
dene('farklı yer sayısı', () => {
  const k = [{ tur: 'sayma', gun: '2026-12-08', yer: 'Balkon' }, { tur: 'ayniYer', gun: '2026-12-08', yer: 'balkon' },
    { tur: 'yeniYer', gun: '2026-12-08', yer: 'banyo rafı' }, { tur: 'odak', gun: '2026-12-08', nesne: 'taş' }];
  assert.strictEqual(C.farkliYer(k), 2);
});
dene('nesne önerisi son 10 oturumu atlar', () => {
  const son = C.NESNELER.slice(0, 10).map(nesne => ({ tur: 'odak', gun: '2026-12-11', nesne }));
  for (let i = 1; i < 30; i++) assert.ok(!C.NESNELER.slice(0, 10).includes(C.nesneOner(son, sabitRastgele(i))));
});

console.log(`\n${gecen} deneme geçti${process.exitCode ? ', hata var' : ''}.`);
