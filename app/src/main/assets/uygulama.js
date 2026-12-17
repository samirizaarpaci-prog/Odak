/*
 * Ekranlar. Kurallar cekirdek.js içinde (window.CEKIRDEK).
 * Telefon işleri Android kabuğundan (window.Kabuk) istenir; tarayıcıda kabuk yoksa sessizce geçilir.
 */
(function () {
  'use strict';
  const C = window.CEKIRDEK;
  const AD = 'Odak';
  const ANAHTAR = 'odak.v1';
  const $ = s => document.querySelector(s);

  /** Ayarlar'daki "Yenilikler". Her yeni sürümde en üste eklenir; README'deki liste de aynı tutulur. */
  const YENILIKLER = [
    {
      surum: '1.0', tarih: 'Aralık 2026', maddeler: [
        'İlk sürüm.',
        'Odaklanma: bir nesneye 10 dakika bakılır. Aklının kaç kez kaydığı ve en uzun kesintisiz odak yazılır; son 7 gün görünür.',
        'Kısa süreli hafıza: nesne sayma, aynı yerde konum ve yeni yerde konum. Üç adım art arda yapılır, her birinin kendi merdiveni vardır.',
        'Nesne sayma ve aynı yerde konum 5 nesneden, yeni yerde konum 3 nesneden başlar; 20 nesneye kadar çıkar. Bakış her adımda 20 saniyedir.',
        'Bir adım üç gün üst üste tutunca 1 nesne artar.',
      ],
    },
  ];

  // ───────────── Kayıt ─────────────

  function bosVeri() {
    return { surum: 1, kayitlar: [], ayar: { ses: true, titresim: true } };
  }
  function yukle() {
    try {
      const v = JSON.parse(localStorage.getItem(ANAHTAR) || 'null');
      if (v && Array.isArray(v.kayitlar)) {
        v.ayar = Object.assign({ ses: true, titresim: true }, v.ayar || {});
        return v;
      }
    } catch (e) {
      // bozuk kayıt: boş başla
    }
    return bosVeri();
  }
  let veri = yukle();
  function kaydet() {
    try {
      localStorage.setItem(ANAHTAR, JSON.stringify(veri));
    } catch (e) {
      tost('Kayıt yapılamadı.');
    }
  }
  const bugun = () => C.gunAnahtari(Date.now());
  const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const kacis = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kayitBul = id => veri.kayitlar.find(k => k.id === id);
  const durumu = (tur, gun) => C.durum(veri.kayitlar, tur, gun || bugun());
  function olay(...a) {
    if (window.__olaylar) window.__olaylar.push(a); // denemeler için
  }

  // ───────────── Telefon: köprü, titreşim, zil ─────────────

  function kopru(ad, ...arg) {
    const b = window.Kabuk;
    if (b && typeof b[ad] === 'function') {
      try {
        return b[ad](...arg);
      } catch (e) {
        // köprü hatası uygulamayı durdurmasın
      }
    }
    return undefined;
  }
  function titret(desen) {
    if (!veri.ayar.titresim) return;
    olay('titret', desen);
    if (window.Kabuk) kopru('titret', desen);
    else if (navigator.vibrate) {
      try { navigator.vibrate(desen.split(',').slice(1).map(Number)); } catch (e) { /* yok */ }
    }
  }
  const ekranAcik = a => kopru('ekranAcik', !!a);

  let ses = null;
  function sesHazirla() {
    try {
      if (!ses) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ses = new AC();
      }
      if (ses && ses.state === 'suspended') ses.resume();
    } catch (e) {
      ses = null;
    }
  }
  function ton(frekans, gecikme, sure, guc) {
    const t0 = ses.currentTime + gecikme;
    const o = ses.createOscillator();
    const g = ses.createGain();
    o.type = 'sine';
    o.frequency.value = frekans;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(guc, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
    o.connect(g);
    g.connect(ses.destination);
    o.start(t0);
    o.stop(t0 + sure + 0.05);
  }
  /** tik: geri sayım · bak: başla · don: arkanı dön · bitis: süre doldu (yumuşak zil) */
  function zil(tur) {
    olay('zil', tur);
    if (!veri.ayar.ses) return;
    sesHazirla();
    if (!ses) return;
    try {
      if (tur === 'tik') ton(880, 0, 0.12, 0.12);
      else if (tur === 'bak') ton(1046, 0, 0.6, 0.28);
      else if (tur === 'don') { ton(659, 0, 0.35, 0.3); ton(659, 0.42, 0.45, 0.3); }
      else if (tur === 'bitis') { ton(528, 0, 2.4, 0.32); ton(792, 0.03, 1.6, 0.1); ton(528, 1.5, 2.6, 0.26); }
    } catch (e) {
      // ses çıkmazsa geç
    }
  }

  // ───────────── Bildirim ve diyalog ─────────────

  let tostZamani = null;
  function tost(metin) {
    const t = $('#tost');
    t.textContent = metin;
    t.classList.add('acik');
    clearTimeout(tostZamani);
    tostZamani = setTimeout(() => t.classList.remove('acik'), 2800);
  }
  function tostGizle() {
    clearTimeout(tostZamani);
    $('#tost').classList.remove('acik');
  }

  let diyalogCoz = null;
  function diyalog({ baslik, metin, tamam = 'Tamam', iptal = 'Vazgeç', tehlike = false }) {
    const d = $('#diyalog');
    d.innerHTML = `<div class="diyalog-kutu" role="alertdialog" aria-modal="true">
      <h3>${kacis(baslik)}</h3>${metin ? `<p>${kacis(metin)}</p>` : ''}
      <div class="dugme-cift"><button class="btn ikincil" data-eylem="diyalog-iptal">${kacis(iptal)}</button>
      <button class="btn ${tehlike ? 'tehlike' : ''}" data-eylem="diyalog-tamam">${kacis(tamam)}</button></div></div>`;
    d.hidden = false;
    if (diyalogCoz) diyalogCoz(false);
    return new Promise(coz => { diyalogCoz = coz; });
  }
  function diyalogKapat(sonuc) {
    const d = $('#diyalog');
    d.hidden = true;
    d.innerHTML = '';
    const c = diyalogCoz;
    diyalogCoz = null;
    if (c) c(sonuc);
  }

  // ───────────── Simgeler ─────────────

  const SVG = (ic, kalinlik) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${kalinlik || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>`;
  const SIMGE = {
    odak: SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>'),
    hafiza: SVG('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><circle cx="17" cy="17" r="3.5"/>'),
    kapat: SVG('<path d="M6 6l12 12M18 6L6 18"/>', 2.2),
    tik: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
    carpi: SVG('<path d="M7 7l10 10M17 7L7 17"/>', 3),
    unlem: SVG('<path d="M12 6.5v7"/><circle cx="12" cy="17.5" r="1.2" fill="currentColor"/>', 3),
  };
  const kutular = n => `<div class="kutular" aria-label="${n}/3 gün">${[0, 1, 2].map(i => `<i class="${i < n ? 'dolu' : ''}"></i>`).join('')}</div>`;
  const GUN_KISA = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];

  /** Odaklanmanın son 7 günü: dolu daire tamamlandı, yarım daire yarıda kaldı, boş yapılmadı. */
  function haftaSeridi(d) {
    return `<div class="hafta-bas"><b>Son 7 gün</b><span>${d.son7Tamam}/7 gün tamamlandı</span></div>
      <div class="hafta" aria-label="Son 7 günde ${d.son7Tamam} gün tamamlandı">${d.son7.map((x, i) =>
        `<div class="gun-nokta ${x.durum || ''} ${i === 6 ? 'bugun' : ''}"><i></i><small>${i === 6 ? 'Bugün' : GUN_KISA[C.haftaGunu(x.gun)]}</small></div>`).join('')}</div>`;
  }

  // ───────────── Sekmeler ─────────────

  let sekme = 'bugun';
  let akis = null; // açık egzersiz ekranı
  let sonGun = bugun();

  function sekmeAc(s) {
    sekme = s;
    for (const ad of ['bugun', 'kayitlar', 'ayarlar']) $('#sayfa-' + ad).hidden = ad !== s;
    document.querySelectorAll('#sekmeler [data-sekme]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sekme === s)));
    ciz();
    window.scrollTo(0, 0);
  }
  function ciz() {
    if (sekme === 'bugun') cizBugun();
    else if (sekme === 'kayitlar') cizKayitlar();
    else cizAyarlar();
  }

  // ───────────── Bugün ─────────────

  function cizBugun() {
    const gun = bugun();
    $('#sayfa-bugun').innerHTML = `
      <header class="ust"><h1>${AD}</h1><div class="tarih" id="tarih">${C.tarihYazisi(gun)}</div></header>
      <p class="ilke">Egzersizler gerçek hayatta yapılır. Telefon yalnızca süreyi tutar ve sonucu yazar.</p>
      ${odakKarti(gun)}
      ${hafizaKarti(gun)}
      <details class="kart bilgi"><summary>Nasıl ilerlerim?</summary>
        <p><b>Odaklanma</b> her gün ${C.ODAK_DAKIKA} dakikadır. Aklının kaç kez kaydığı ilerlemeni gösterir.</p>
        <p><b>Kısa süreli hafızada</b> her adımın kendi aşaması var. Bir adımı üç gün üst üste tutturunca 1 nesne artar. Bir gün tutmazsa ya da o adımı yapmazsan o adımın sayacı sıfırlanır.</p>
        <p>Günün yalnızca ilk denemesi sayılır. Sonra istediğin kadar alıştırma yapabilirsin; alıştırma aşamayı etkilemez.</p>
      </details>`;
  }

  function odakKarti(gun) {
    const d = C.odakDurum(veri.kayitlar, gun);
    const s = d.bugunSayilan;
    let yazi, sinif = '';
    if (s && s.basarili) {
      yazi = s.kayma ? `Bugün tamamlandı. Aklın ${s.kayma} kez kaydı.` : 'Bugün tamamlandı. Aklın hiç kaymadı.';
      sinif = 'iyi';
    } else if (s) {
      yazi = 'Bugün yarıda kaldı. Yarın yeniden.';
      sinif = 'kotu';
    } else yazi = 'Bugün henüz yapılmadı.';
    return `<article class="kart odak" data-kart="odak">
      <div class="egz-bas"><div class="simge">${SIMGE.odak}</div><div><h2>Odaklanma</h2><p>Bir nesneye ${C.ODAK_DAKIKA} dakika bak. Aklın kayınca fark et, geri dön.</p></div></div>
      ${haftaSeridi(d)}
      <p class="durum-yazi ${sinif}">${yazi}</p>
      <button class="btn" data-eylem="odak-ac">${s ? 'Alıştırma yap' : 'Başla'}</button>
    </article>`;
  }

  function hafizaKarti(gun) {
    const satirlar = C.HAFIZA.map((tur, i) => {
      const E = C.EGZERSIZLER[tur];
      const d = durumu(tur, gun);
      const s = d.bugunSayilan;
      const toplam = E.asamalar.length;
      let rozet = '';
      if (s && d.bugunGecti) rozet = '<span class="rozet iyi">Aşama geçildi</span>';
      else if (s && s.basarili) rozet = '<span class="rozet iyi">Bugün tuttu</span>';
      else if (s) rozet = '<span class="rozet kotu">Bugün tutmadı</span>';
      return `<div class="adim-satir" data-adim="${tur}"><span class="adim-no">${i + 1}</span>
        <div class="adim-ad"><b>${E.ad}</b><small>${d.tamam ? `Aşama ${toplam}/${toplam} · bakım` : `Aşama ${d.asama + 1}/${toplam}`} · ${C.asamaYazisi(tur, d.asama)}</small>${rozet}</div>
        ${kutular(d.seri)}</div>`;
    }).join('');
    const sira = C.siradakiAdim(veri.kayitlar, gun);
    const kalan = C.HAFIZA.filter(t => C.sayilirMi(veri.kayitlar, t, gun)).length;
    let yazi, dugme;
    if (kalan === 3) {
      yazi = 'Bugün henüz yapılmadı. Üç adım art arda yapılır.';
      dugme = 'Başla';
    } else if (!sira) {
      yazi = 'Bugünkü üç adım bitti.';
      dugme = 'Alıştırma yap';
    } else {
      yazi = kalan === 1 ? 'Bugün 1 adım kaldı.' : `Bugün ${kalan} adım kaldı.`;
      dugme = sira === 'sayma' ? 'Başla' : `Devam et: ${C.EGZERSIZLER[sira].ad}`;
    }
    return `<article class="kart hafiza" data-kart="hafiza">
      <div class="egz-bas"><div class="simge">${SIMGE.hafiza}</div><div><h2>Kısa süreli hafıza</h2><p>Bir yere ${C.BAKIS_SN} saniye bak, arkanı dön, hatırla.</p></div></div>
      <div class="adim-satirlar">${satirlar}</div>
      <p class="durum-yazi">${yazi}</p>
      <button class="btn" data-eylem="hafiza-ac">${dugme}</button>
    </article>`;
  }

  // ───────────── Egzersiz ekranı ─────────────

  function ekranCerceve(tur, baslik, govde, alt) {
    return `<header class="ekran-ust ${tur}"><button class="kapat" data-eylem="akis-kapat" aria-label="Kapat">${SIMGE.kapat}</button><h2>${baslik}</h2></header>
      <div class="ekran-govde ${tur}">${govde}</div>${alt ? `<footer class="ekran-alt ${tur}">${alt}</footer>` : ''}`;
  }

  function cizAkis() {
    const e = $('#ekran');
    if (!akis || (akis.tur === 'odak' && akis.adim === 'oturum')) {
      e.hidden = true;
      e.innerHTML = '';
      return;
    }
    let html;
    if (akis.tur === 'odak') html = akis.adim === 'hazirlik' ? odakHazirlik() : odakSonuc();
    else {
      html = {
        hazirlik: hafizaHazirlik, giris: hafizaGiris, 'geri-sayim': hafizaSayim, bakis: hafizaSayim,
        say: hafizaSay, kontrol: hafizaKontrol, sonuc: hafizaSonuc,
      }[akis.adim]();
    }
    e.innerHTML = html;
    e.hidden = false;
    const g = e.querySelector('.ekran-govde');
    if (g) g.scrollTop = 0;
    if ($('#yer')) yerUyariGuncelle();
  }

  function akisKapat() {
    zamanlayiciDurdur();
    ekranAcik(false);
    akis = null;
    cizAkis();
    ciz();
  }

  /** Kapat ya da geri tuşu: yarım kalan denemeyi sormadan atma. */
  function akisKapatSor() {
    if (!akis) return;
    if (akis.tur === 'hafiza' && (akis.adim === 'geri-sayim' || akis.adim === 'bakis')) {
      adimIptal('Bakış yarıda bırakıldı; deneme kaydedilmedi.');
      return;
    }
    if (akis.tur === 'hafiza' && (akis.adim === 'say' || akis.adim === 'kontrol')) {
      diyalog({ baslik: 'Deneme kaydedilmeden kapansın mı?', metin: 'Sonucu girmeden çıkarsan bu deneme hiç yapılmamış sayılır.', tamam: 'Kapat' })
        .then(ok => { if (ok) akisKapat(); });
      return;
    }
    akisKapat();
  }

  // ───────────── Zamanlayıcı ─────────────

  let zamanlayici = null;
  function zamanlayiciKur() {
    if (!zamanlayici) zamanlayici = setInterval(tik, 200);
  }
  function zamanlayiciDurdur() {
    if (zamanlayici) clearInterval(zamanlayici);
    zamanlayici = null;
  }
  function tik() {
    if (!akis) {
      zamanlayiciDurdur();
      return;
    }
    const simdi = Date.now();
    if (akis.tur === 'odak' && akis.adim === 'oturum') {
      if (!akis.baslangic) {
        const kalan = Math.ceil((akis.hazirlikBitis - simdi) / 1000);
        if (kalan <= 0) {
          akis.baslangic = akis.hazirlikBitis;
          zil('bak');
          titret('0,80');
          karanlikYaz();
        } else if (kalan !== akis.sonSayi) {
          akis.sonSayi = kalan;
          const s = $('#kSayi');
          if (s) s.textContent = kalan;
        }
      } else if (simdi - akis.baslangic >= akis.sureMs) {
        odakBitir('tamam');
      }
    } else if (akis.tur === 'hafiza' && akis.adim === 'geri-sayim') {
      const kalan = Math.ceil((akis.bakisBaslangic - simdi) / 1000);
      if (kalan <= 0) {
        akis.adim = 'bakis';
        akis.sonSayi = null;
        zil('bak');
        titret('0,120');
        cizAkis();
      } else if (kalan !== akis.sonSayi) {
        akis.sonSayi = kalan;
        zil('tik');
        const s = $('#buyukSayi');
        if (s) s.textContent = kalan;
      }
    } else if (akis.tur === 'hafiza' && akis.adim === 'bakis') {
      const kalan = Math.ceil((akis.bakisBaslangic + akis.bakisMs - simdi) / 1000);
      if (kalan <= 0) {
        akis.adim = 'say';
        akis.sayilan = 0;
        zamanlayiciDurdur();
        zil('don');
        titret('0,300,150,300');
        cizAkis();
      } else {
        const s = $('#buyukSayi');
        if (s && s.textContent !== String(kalan)) s.textContent = kalan;
      }
    } else {
      zamanlayiciDurdur();
    }
  }

  // ───────────── Odaklanma ─────────────

  function odakAc() {
    akis = { tur: 'odak', adim: 'hazirlik', nesne: '' };
    cizAkis();
  }

  function odakHazirlik() {
    const d = C.odakDurum(veri.kayitlar, bugun());
    const alistirma = !!d.bugunSayilan;
    return ekranCerceve('odak', 'Odaklanma', `
      <div class="asama-bant odak">${C.ODAK_DAKIKA} dakika${alistirma ? ' <span class="rozet">Alıştırma</span>' : ''}</div>
      <label class="alan-etiket" for="nesne">Bugün neye bakacaksın?</label>
      <div class="girdi-satir"><input id="nesne" type="text" maxlength="60" placeholder="örnek: bir kalem" value="${kacis(akis.nesne)}" autocomplete="off" enterkeyhint="done">
        <button class="kucuk-btn" data-eylem="nesne-oner">Öner</button></div>
      <ol class="adimlar">
        <li>Telefonu sessize al. Başla'ya bastıktan sonra yanına bırak; 5 saniye sonra hafif bir zil çalar.</li>
        <li>Nesneye bak. Yalnızca onu ve onunla ilgili şeyleri düşün.</li>
        <li>Aklının kaydığını fark edince ekrana bir kez dokun ve nesneye dön. Kaymak hata değil; fark etmek egzersizin kendisi.</li>
        <li>${C.ODAK_DAKIKA} dakika dolunca zil çalar. Erken bitirmek için sağ üstteki düğmeye basılı tut.</li>
      </ol>
      <p class="not">${alistirma ? 'Bugünün sayılan oturumu yapıldı. Bu oturum alıştırma olarak kaydedilir.' : `Günün ilk oturumu sayılır. ${C.ODAK_DAKIKA} dakika dolmadan bitirirsen ya da uygulamadan çıkarsan o gün yarıda kalmış olur.`}</p>`,
      '<button class="btn odak" data-eylem="odak-basla">Başla</button>');
  }

  function odakBasla() {
    const girdi = $('#nesne');
    const nesne = (girdi ? girdi.value : akis.nesne || '').trim();
    if (!nesne) {
      tost('Önce neye bakacağını yaz ya da Öner\'e dokun.');
      if (girdi) girdi.focus();
      return;
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    tostGizle();
    sesHazirla();
    const simdi = Date.now();
    akis = {
      tur: 'odak', adim: 'oturum', nesne, gun: bugun(), sureMs: C.ODAK_DAKIKA * 60000,
      hazirlikBitis: simdi + 5000, baslangic: null, dokunuslar: [], sonSayi: 5,
    };
    cizAkis();
    const k = $('#karanlik');
    k.innerHTML = `<button class="bitir" id="bitir"><span class="dolum"></span><span>Bitir · basılı tut</span></button>
      <div class="k-ust" id="kUst">Telefonu bırak</div>
      <div class="k-nesne">${kacis(nesne)}</div>
      <div class="k-sayi" id="kSayi">5</div>
      <div class="k-ipucu" id="kIpucu">Zil çalınca nesneye bak</div>`;
    k.hidden = false;
    ekranAcik(true);
    kopru('karanlik', true);
    kopru('parlaklik', '0.08');
    titret('0,60');
    zamanlayiciKur();
  }

  function karanlikYaz() {
    const u = $('#kUst'), s = $('#kSayi'), i = $('#kIpucu');
    if (u) u.textContent = 'Nesneye bak';
    if (s) s.textContent = akis.dokunuslar.length ? akis.dokunuslar.length : '';
    if (i) i.textContent = 'Aklın kayınca ekrana dokun';
  }

  function karanlikDokunus(e) {
    if (!akis || akis.tur !== 'odak' || akis.adim !== 'oturum') return;
    if (e.target.closest('#bitir')) {
      uzunBasBasla();
      return;
    }
    if (!akis.baslangic) return; // hazırlık süresindeki dokunuş sayılmaz
    const t = Date.now() - akis.baslangic;
    const son = akis.dokunuslar[akis.dokunuslar.length - 1];
    if (son != null && t - son < 600) return; // çift dokunuş tek sayılır
    akis.dokunuslar.push(t);
    titret('0,25');
    const s = $('#kSayi');
    if (s) {
      s.textContent = akis.dokunuslar.length;
      s.classList.add('parla');
      setTimeout(() => s.classList.remove('parla'), 220);
    }
  }

  let uzunBas = null;
  function uzunBasBasla() {
    const b = $('#bitir');
    if (b) b.classList.add('basili');
    clearTimeout(uzunBas);
    uzunBas = setTimeout(() => {
      uzunBas = null;
      if (akis && akis.tur === 'odak' && akis.adim === 'oturum') odakBitir('erken');
    }, 1500);
  }
  function uzunBasBirak() {
    if (uzunBas) {
      clearTimeout(uzunBas);
      uzunBas = null;
    }
    const b = $('#bitir');
    if (b) b.classList.remove('basili');
  }

  function karanlikKapat() {
    uzunBasBirak();
    const k = $('#karanlik');
    k.hidden = true;
    k.innerHTML = '';
    zamanlayiciDurdur();
    ekranAcik(false);
    kopru('karanlik', false);
    kopru('parlaklik', '-1');
  }

  /** Zil çalmadan çıkıldıysa oturum hiç başlamamış sayılır. */
  function odakIptal(mesaj) {
    const nesne = akis.nesne;
    karanlikKapat();
    akis = { tur: 'odak', adim: 'hazirlik', nesne };
    cizAkis();
    if (mesaj) tost(mesaj);
  }

  /** sebep: tamam · erken (basılı tutarak bitirdi) · cikti (uygulamadan çıktı) */
  function odakBitir(sebep) {
    if (!akis || akis.tur !== 'odak' || akis.adim !== 'oturum') return;
    if (!akis.baslangic) {
      odakIptal(sebep === 'cikti' ? 'Oturum başlamadan uygulamadan çıktın; kaydedilmedi.' : 'Oturum başlamadan bitirildi; kaydedilmedi.');
      return;
    }
    const simdi = Date.now();
    const sure = sebep === 'tamam' ? akis.sureMs : Math.min(akis.sureMs, simdi - akis.baslangic);
    const ozet = C.odakOzet(sure, akis.dokunuslar);
    const gun = akis.gun;
    const kayit = {
      id: yeniId(), tur: 'odak', gun, zaman: simdi, sayildi: C.sayilirMi(veri.kayitlar, 'odak', gun),
      basarili: sebep === 'tamam', sebep, nesne: akis.nesne, hedefSn: Math.round(akis.sureMs / 1000),
      sureMs: sure, kayma: ozet.kayma, enUzunMs: ozet.enUzunMs, dokunuslar: akis.dokunuslar.slice(),
    };
    veri.kayitlar.push(kayit);
    kaydet();
    karanlikKapat();
    if (sebep === 'tamam') {
      zil('bitis');
      titret('0,350,200,350');
    }
    akis = { tur: 'odak', adim: 'sonuc', kayitId: kayit.id };
    cizAkis();
  }

  function odakSonuc() {
    const k = kayitBul(akis.kayitId);
    let baslik, alt;
    const dakika = Math.round(k.hedefSn / 60);
    if (k.basarili) {
      baslik = 'Tamamlandı';
      alt = `Dikkatini ${dakika} dakika boyunca ${kacis(k.nesne)} üzerinde tuttun.`;
    } else if (k.sebep === 'cikti') {
      baslik = 'Yarıda kaldı';
      alt = `Oturum sürerken uygulamadan çıktın (${C.sureYazisi(k.sureMs)} sonra).`;
    } else {
      baslik = 'Erken bitirildi';
      alt = `${C.sureYazisi(k.sureMs)} sonra bitirdin; hedef ${dakika} dakikaydı.`;
    }
    const d = C.odakDurum(veri.kayitlar, k.gun);
    const hafta = k.sayildi
      ? haftaSeridi(d)
      : '<p class="buyuk">Alıştırma</p><p>Bugünün sayılan oturumu daha önce yapıldı; bu oturum son 7 güne eklenmez.</p>';
    return ekranCerceve('odak', 'Odaklanma', `
      <div class="sonuc ${k.basarili ? 'iyi' : 'kotu'}"><div class="sonuc-simge">${k.basarili ? SIMGE.tik : SIMGE.carpi}</div><h3>${baslik}</h3><p>${alt}</p></div>
      <div class="olcu-izgara">
        <div><b>${k.kayma}</b><span>kez aklının kaydığını fark ettin</span></div>
        <div><b>${C.sureYazisi(k.enUzunMs)}</b><span>en uzun kesintisiz odak</span></div>
      </div>
      <div class="asama-kart odak">${hafta}</div>
      <div class="yazi-alan">
        <label class="alan-etiket" for="betimleme">Nesneyi yaz <span>(isteğe bağlı)</span></label>
        <p class="ipucu">Ne gördün? Biçimi, rengi, dokusu, izleri, sana hatırlattıkları…</p>
        <textarea id="betimleme" rows="6" placeholder="${kacis(k.nesne)}…">${kacis(k.yazi || '')}</textarea>
        <p class="yazi-durum" id="yaziDurum">${k.yazi ? 'Yazı kaydedildi.' : 'Yazdıkların kendiliğinden kaydedilir.'}</p>
      </div>`,
      `<div class="dugme-cift"><button class="btn ikincil" data-eylem="yazi-paylas" data-id="${k.id}" ${k.yazi && k.yazi.trim() ? '' : 'disabled'}>Yazıyı paylaş</button>
       <button class="btn odak" data-eylem="akis-kapat">Tamam</button></div>`);
  }

  function yaziMetni(k) {
    return `${k.nesne}\n\n${(k.yazi || '').trim()}\n\n— ${C.tarihYazisi(k.gun)}, ${C.sureYazisi(k.hedefSn * 1000)} odaklanma`;
  }
  function paylas(metin) {
    olay('paylas', metin);
    if (window.Kabuk) {
      kopru('paylas', metin);
      return;
    }
    if (navigator.share) navigator.share({ text: metin }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(metin).then(() => tost('Yazı kopyalandı.'), () => tost('Paylaşılamadı.'));
  }

  // ───────────── Kısa süreli hafıza ─────────────
  // Bir oturum: 1) nesne sayma → 2) aynı yere 20 sn daha bakıp konum → 3) başka bir yerde konum.
  // Her adımın kendi merdiveni ve günün ilk geçerli denemesi vardır.

  /** Bugün sayılan son geçerli sayma: aynı yerde konum için yer ve oradaki nesne sayısı. */
  function bugunkuSayma(gun) {
    const l = veri.kayitlar.filter(k => k.tur === 'sayma' && !k.olay && k.gun === gun && !k.gecersiz);
    return l.length ? l[l.length - 1] : null;
  }

  function hafizaAc() {
    const gun = bugun();
    const sira = C.siradakiAdim(veri.kayitlar, gun);
    const s = bugunkuSayma(gun);
    const oturum = yeniId();
    if (sira === 'ayniYer' && s) akis = { tur: 'hafiza', oturum, adim: 'giris', adimTur: 'ayniYer', yer1: s.yer, gercek1: s.gercek, devam: true };
    else if (sira === 'yeniYer') akis = { tur: 'hafiza', oturum, adim: 'giris', adimTur: 'yeniYer', yer1: s ? s.yer : '', yer: '', devam: true };
    else akis = { tur: 'hafiza', oturum, adim: 'hazirlik', adimTur: 'sayma', yer: '' };
    cizAkis();
  }

  function bastan() {
    akis = { tur: 'hafiza', oturum: yeniId(), adim: 'hazirlik', adimTur: 'sayma', yer: '' };
    cizAkis();
  }

  /** Üç adımın listesi: bugün yapılanlar işaretli, şimdiki adım vurgulu. */
  function adimListesi(simdi) {
    const gun = bugun();
    return `<ol class="adim-listesi">${C.HAFIZA.map((tur, i) => {
      const d = durumu(tur, gun);
      const s = d.bugunSayilan;
      const sinif = [tur === simdi ? 'simdi' : '', s ? (s.basarili ? 'iyi' : 'kotu') : ''].join(' ').trim();
      const isaret = s && tur !== simdi ? (s.basarili ? SIMGE.tik : SIMGE.carpi) : String(i + 1);
      const ek = tur === simdi && s ? '<span class="rozet">Alıştırma</span>' : '';
      return `<li class="${sinif}" data-adim="${tur}"><span class="no">${isaret}</span>
        <div><b>${C.EGZERSIZLER[tur].ad}</b><small>Aşama ${d.asama + 1} · ${C.asamaYazisi(tur, d.asama)}</small></div>${ek}</li>`;
    }).join('')}</ol>`;
  }

  function onerilerHtml() {
    const secili = C.normal(akis.yer);
    return `<div class="oneriler">${akis.oneriler.map(o => `<button class="cip ${C.normal(o) === secili ? 'secili' : ''}" data-eylem="yer-sec" data-yer="${kacis(o)}">${kacis(o)}</button>`).join('')}</div>`;
  }
  const yerGirdisi = ornek => `<input id="yer" type="text" maxlength="60" placeholder="örnek: ${ornek}" value="${kacis(akis.yer)}" autocomplete="off" enterkeyhint="done">`;

  const NESNE_KURALLARI = `<details class="kurallar"><summary>Hangi şey nesne sayılır?</summary><ul>
      <li>Seçtiğin alanın içinde duran, adını söyleyebildiğin her şey bir nesnedir.</li>
      <li>Aynı türden birkaç tane varsa her biri ayrı sayılır: 3 kalem, 3 nesne.</li>
      <li>Alanın kendisi (masa, raf, duvar) ve sabit parçalar (priz, kulp) sayılmaz.</li>
      <li>Çok sayıda aynı şeyin yan yana durduğu yerleri (kitap dizisi, tabak yığını) seçme.</li>
      <li>Kontrolde emin olmadığın bir nesneyi yanlış say.</li>
    </ul></details>`;
  const KONUM_KURALLARI = `<details class="kurallar"><summary>Yer nasıl söylenir?</summary><ul>
      <li>Nesneyi ve yerini birlikte söyle: "kalem, defterin sağında", "fincan, rafın sol ucunda".</li>
      <li>Yeri başka bir şeye göre söyle: üstünde, altında, sağında, solunda, önünde, arkasında, ortada, köşede.</li>
      <li>Kontrolde yeri tutmuyorsa ya da nesne orada değilse yanlış say.</li>
      <li>Emin olmadığın nesneyi hiç söyleme; tek bir yanlış yer denemeyi bozar.</li>
    </ul></details>`;

  function alistirmaNotu(tur, gun, ilk) {
    return C.sayilirMi(veri.kayitlar, tur, gun) ? ilk : `Bugün ${C.EGZERSIZLER[tur].ad.toLocaleLowerCase('tr-TR')} adımının sayılan denemesi yapıldı. Bu deneme alıştırma olarak kaydedilir.`;
  }

  /** 1. adımın hazırlığı: yer seçimi. Yer, aynı yerde konum adımına da yetecek kadar nesneli olmalı. */
  function hafizaHazirlik() {
    const gun = bugun();
    const nS = C.hedef('sayma', durumu('sayma', gun).asama);
    const nA = C.hedef('ayniYer', durumu('ayniYer', gun).asama);
    const enAz = Math.max(nS, nA);
    if (!akis.oneriler || akis.onerilerN !== enAz) {
      akis.oneriler = C.yerOner(veri.kayitlar, enAz, gun, 3);
      akis.onerilerN = enAz;
    }
    return ekranCerceve('hafiza', 'Kısa süreli hafıza', `
      ${adimListesi('sayma')}
      <label class="alan-etiket" for="yer">Nereye bakacaksın?</label>
      ${yerGirdisi('mutfak tezgâhı')}
      ${onerilerHtml()}
      <div class="uyari-kutu" id="yerUyari" hidden></div>
      <p class="ipucu">Üstünde en az ${enAz} nesne olan bir alan seç: masa, raf, tezgâh, vitrin. Fazlası saymayı zorlaştırır. Her gün başka bir yer olsun; tanıdık yerde nesneleri gözünle değil hafızanla sayarsın.</p>
      <ol class="adimlar">
        <li>Yerin önüne geç ama henüz bakma.</li>
        <li>Başla'ya bas. 3 saniye sonra zil çalınca ${C.BAKIS_SN} saniye bak.</li>
        <li>İkinci zilde arkanı dön. Gördüğün nesneleri tek tek sesli söyle, her biri için ekrana dokun.</li>
        <li>Sonra dönüp kontrol et. Ardından aynı yere bir kez daha bakıp nesnelerin yerlerini söyleyeceksin.</li>
      </ol>
      ${NESNE_KURALLARI}
      <p class="not">${alistirmaNotu('sayma', gun, 'Günün ilk denemesi sayılır. Yerde gerekenden az nesne çıkarsa deneme sayılmaz, başka bir yerle yeniden denersin.')}</p>`,
      '<button class="btn hafiza" data-eylem="adim-basla">Başla</button>');
  }

  /** 2. ve 3. adımın girişi. */
  function hafizaGiris() {
    const tur = akis.adimTur;
    const gun = bugun();
    const n = C.hedef(tur, durumu(tur, gun).asama);
    const not = alistirmaNotu(tur, gun, 'Günün ilk denemesi sayılır.');
    if (tur === 'ayniYer') {
      return ekranCerceve('hafiza', 'Kısa süreli hafıza', `
        ${adimListesi(tur)}
        <div class="yer-kutu"><small>Bakacağın yer</small><b>${kacis(akis.yer1)}</b></div>
        <p class="yonerge">Aynı yere ${C.BAKIS_SN} saniye daha bak. Bu kez nesnelerin nerede durduğuna dikkat et.</p>
        <ol class="adimlar">
          <li>Başla'ya bas. 3 saniye sonra zil çalınca bak.</li>
          <li>İkinci zilde arkanı dön. Her nesneyi yeriyle sesli söyle, her biri için ekrana dokun.</li>
          <li>En az ${n} nesne söyle. Emin olmadığını söyleme; tek bir yanlış yer denemeyi bozar.</li>
          <li>Sonra dönüp kontrol et.</li>
        </ol>
        ${KONUM_KURALLARI}
        ${akis.devam ? `<div class="bastan-kutu"><p>O yerin önünde değil misin? Yeni bir yerde baştan başlayabilirsin; sayma o zaman alıştırma olur.</p>
          <button class="kucuk-btn" data-eylem="bastan">Başka yerde baştan başla</button></div>` : ''}
        <p class="not">${not}</p>`,
        '<button class="btn hafiza" data-eylem="adim-basla">Başla</button>');
    }
    if (!akis.oneriler || akis.onerilerN !== n) {
      akis.oneriler = C.yerOner(veri.kayitlar, n, gun, 3, null, akis.yer1);
      akis.onerilerN = n;
    }
    return ekranCerceve('hafiza', 'Kısa süreli hafıza', `
      ${adimListesi(tur)}
      <p class="yonerge">Şimdi başka bir yere geç.${akis.yer1 ? ` Bugün sayma yaptığın yer (${kacis(akis.yer1)}) olmasın.` : ''}</p>
      <label class="alan-etiket" for="yer">Yeni yer neresi?</label>
      ${yerGirdisi('balkon')}
      ${onerilerHtml()}
      <div class="uyari-kutu" id="yerUyari" hidden></div>
      <ol class="adimlar">
        <li>Yeni yerin önüne geç ama henüz bakma.</li>
        <li>Başla'ya bas. 3 saniye sonra zil çalınca ${C.BAKIS_SN} saniye bak.</li>
        <li>İkinci zilde arkanı dön. En az ${n} nesneyi yeriyle sesli söyle, her biri için ekrana dokun.</li>
        <li>Sonra dönüp kontrol et.</li>
      </ol>
      ${KONUM_KURALLARI}
      <p class="not">${not}</p>`,
      '<button class="btn hafiza" data-eylem="adim-basla">Başla</button>');
  }

  function yerUyariGuncelle() {
    const u = $('#yerUyari');
    if (!u || !akis) return;
    const gun = bugun();
    const n = C.normal(akis.yer);
    if (akis.adimTur === 'yeniYer' && n && akis.yer1 && n === C.normal(akis.yer1)) {
      u.textContent = 'Bugün bu yerde sayma yaptın. Yeni yerde konum için başka bir yer seç.';
      u.hidden = false;
    } else {
      const g = C.yerTekrar(veri.kayitlar, akis.yer, gun);
      if (g) {
        const ne = g === gun ? 'bugün' : C.tarihYazisi(g).split(',')[0] + ' günü';
        u.textContent = `Bu yere ${ne} baktın. Mümkünse başka bir yer seç.`;
        u.hidden = false;
      } else u.hidden = true;
    }
    document.querySelectorAll('[data-eylem="yer-sec"]').forEach(b => b.classList.toggle('secili', C.normal(b.dataset.yer) === n));
  }

  function adimBasla() {
    const tur = akis.adimTur;
    let yer = akis.yer1;
    if (tur !== 'ayniYer') {
      const girdi = $('#yer');
      yer = (girdi ? girdi.value : akis.yer || '').trim();
      if (!yer) {
        tost('Önce nereye bakacağını yaz ya da bir öneri seç.');
        if (girdi) girdi.focus();
        return;
      }
      if (tur === 'yeniYer' && akis.yer1 && C.normal(yer) === C.normal(akis.yer1)) {
        tost('Bugün sayma bu yerde yapıldı. Başka bir yer seç.');
        return;
      }
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    tostGizle();
    sesHazirla();
    const gun = bugun();
    const d = durumu(tur, gun);
    Object.assign(akis, {
      adim: 'geri-sayim', yer, gun, asama: d.asama, hedef: C.hedef(tur, d.asama), bakisMs: C.BAKIS_SN * 1000,
      bakisBaslangic: Date.now() + 3000, sonSayi: 3, sayilan: 0, kacirilan: 0, yanlis: 0,
    });
    if (tur === 'sayma') akis.yer1 = yer;
    ekranAcik(true);
    zil('tik');
    cizAkis();
    zamanlayiciKur();
  }

  /** Bakış yarıda kaldı: kayıt yok, adımın başına dönülür. */
  function adimIptal(mesaj) {
    zamanlayiciDurdur();
    ekranAcik(false);
    akis.adim = akis.adimTur === 'sayma' ? 'hazirlik' : 'giris';
    cizAkis();
    if (mesaj) tost(mesaj);
  }

  function hafizaSayim() {
    const bak = akis.adim === 'bakis';
    const bitis = bak ? akis.bakisBaslangic + akis.bakisMs : akis.bakisBaslangic;
    const sayi = Math.max(1, Math.ceil((bitis - Date.now()) / 1000));
    const neye = { sayma: 'Nesnelere', ayniYer: 'Nesnelerin yerlerine', yeniYer: 'Nesnelere ve yerlerine' }[akis.adimTur];
    return ekranCerceve('hafiza', C.EGZERSIZLER[akis.adimTur].ad, `
      <div class="sayim ${bak ? 'bak' : ''}">
        <div class="ust-yazi">${bak ? 'Bak' : 'Hazırlan'}</div>
        <div class="buyuk-sayi" id="buyukSayi">${sayi}</div>
        <div class="alt-yazi">${bak ? `${kacis(akis.yer)}<br>${neye} dikkat et. Zil çalınca arkanı dön.` : `Zil çalınca bak: ${kacis(akis.yer)}`}</div>
      </div>`, '');
  }

  function hafizaSay() {
    const sayma = akis.adimTur === 'sayma';
    return ekranCerceve('hafiza', C.EGZERSIZLER[akis.adimTur].ad, `
      <p class="yonerge">${sayma
        ? 'Arkanı dön. Gördüğün nesneleri tek tek sesli söyle, her biri için aşağıdaki alana dokun.'
        : `Arkanı dön. Her nesneyi yeriyle sesli söyle, her biri için aşağıdaki alana dokun. En az ${akis.hedef} nesne.`}</p>
      <button class="sayac-alan" data-eylem="say-artir" aria-label="Bir nesne daha"><b id="sayacSayi">${akis.sayilan}</b><span>${sayma ? 'nesne söyledim' : 'nesneyi yeriyle söyledim'}</span></button>
      <div class="sayac-alt"><button class="kucuk-btn" data-eylem="say-azalt">Bir geri al</button></div>`,
      `<button class="btn hafiza" data-eylem="say-bitti">${sayma ? 'Saydım' : 'Söyledim'}</button>`);
  }

  function sonucHesapla() {
    if (akis.adimTur === 'sayma') return C.saymaSonuc(akis.sayilan, akis.kacirilan, akis.yanlis, akis.hedef);
    return C.konumSonuc(akis.sayilan, akis.yanlis, akis.hedef, akis.adimTur === 'ayniYer' ? akis.gercek1 : null);
  }
  function kontrolOzetYazisi(s) {
    return akis.adimTur === 'sayma'
      ? `Söylediğin ${s.sayilan} · Doğru ${s.dogru} · Orada olan ${s.gercek}`
      : `Söylediğin ${s.sayilan} · Yeri doğru ${s.dogru} · Gereken ${akis.hedef}`;
  }
  const sayici = (ad, baslik, aciklama, deger) => `<div class="sayici-satir"><div><b>${baslik}</b><small>${aciklama}</small></div>
      <div class="sayici"><button data-eylem="${ad}-azalt" aria-label="Azalt">−</button><output id="${ad}">${deger}</output><button data-eylem="${ad}-artir" aria-label="Artır">+</button></div></div>`;

  function hafizaKontrol() {
    const s = sonucHesapla();
    const sayma = akis.adimTur === 'sayma';
    return ekranCerceve('hafiza', C.EGZERSIZLER[akis.adimTur].ad, `
      <p class="yonerge">${sayma ? 'Şimdi dönüp bak. Söylediğin nesneleri tek tek kontrol et.' : 'Şimdi dönüp bak. Söylediğin her nesnenin yerini kontrol et.'}</p>
      ${sayma ? sayici('kacirilan', 'Söylemediğim nesne', 'Orada olup söylemediklerin', s.kacirilan) : ''}
      ${sayma ? sayici('yanlis', 'Orada olmayan', 'Söyleyip de orada olmayanlar', s.yanlis) : sayici('yanlis', 'Yanlış', 'Yeri tutmayan ya da orada olmayan', s.yanlis)}
      <p class="ozet-satir" id="kontrolOzet">${kontrolOzetYazisi(s)}</p>`,
      '<button class="btn hafiza" data-eylem="adim-kaydet">Sonucu kaydet</button>');
  }
  function kontrolGuncelle() {
    const s = sonucHesapla();
    akis.yanlis = s.yanlis;
    if ($('#kacirilan')) $('#kacirilan').textContent = s.kacirilan;
    $('#yanlis').textContent = s.yanlis;
    $('#kontrolOzet').textContent = kontrolOzetYazisi(s);
  }

  function adimKaydet() {
    const tur = akis.adimTur;
    const gun = akis.gun;
    const s = sonucHesapla();
    const onceki = durumu(tur, gun);
    const kayit = {
      id: yeniId(), tur, gun, zaman: Date.now(), oturum: akis.oturum,
      sayildi: s.gecerli && C.sayilirMi(veri.kayitlar, tur, gun), basarili: s.basarili, gecersiz: !s.gecerli,
      asama: akis.asama, hedef: akis.hedef, yer: akis.yer, bakisSn: Math.round(akis.bakisMs / 1000),
      sayilan: s.sayilan, yanlis: s.yanlis, dogru: s.dogru,
    };
    if (tur === 'sayma') Object.assign(kayit, { kacirilan: s.kacirilan, gercek: s.gercek });
    if (tur === 'ayniYer' && akis.gercek1 != null) kayit.yerdeki = akis.gercek1;
    veri.kayitlar.push(kayit);
    kaydet();
    const sonraki = durumu(tur, gun);
    ekranAcik(false);
    titret(s.basarili ? '0,60,90,60' : '0,140');
    if (tur === 'sayma') akis.gercek1 = s.gercek;
    Object.assign(akis, { adim: 'sonuc', kayitId: kayit.id, onceki, sonraki });
    cizAkis();
  }

  function hafizaSonuc() {
    const k = kayitBul(akis.kayitId);
    const tur = k.tur;
    let sinif, simge, baslik, alt, olcu;
    if (k.gecersiz) {
      sinif = 'uyari';
      simge = SIMGE.unlem;
      baslik = 'Bu yer bu aşama için az nesneli';
      alt = tur === 'sayma'
        ? `Orada ${k.gercek} nesne varmış; bu aşama en az ${k.hedef} istiyor. Deneme sayılmadı. Daha kalabalık bir yerle yeniden dene.`
        : `Orada ${k.yerdeki} nesne var; bu aşama ${k.hedef} nesnenin yerini istiyor. Bu adım bugün sayılmadı; daha kalabalık bir yerde baştan başlayabilirsin.`;
    } else if (k.basarili) {
      sinif = 'iyi';
      simge = SIMGE.tik;
      baslik = 'Hepsi doğru';
      alt = tur === 'sayma' ? `${k.gercek} nesnenin hepsini söyledin.` : `${k.dogru} nesneyi yeriyle doğru söyledin.`;
    } else {
      sinif = 'kotu';
      simge = SIMGE.carpi;
      if (tur === 'sayma') {
        const parca = [];
        if (k.kacirilan) parca.push(`${k.kacirilan} nesne kaçırdın`);
        if (k.yanlis) parca.push(`${k.yanlis} yanlış`);
        baslik = parca.join(', ');
        alt = `Orada ${k.gercek} nesne vardı; ${k.dogru} tanesini doğru söyledin.`;
      } else if (k.yanlis) {
        baslik = `${k.yanlis} yanlış yer`;
        alt = `Söylediğin ${k.sayilan} nesneden ${k.dogru} tanesinin yeri doğruydu.`;
      } else {
        baslik = `${k.dogru}/${k.hedef} nesne`;
        alt = `Bu aşama en az ${k.hedef} nesnenin yerini istiyor; ${k.dogru} tanesini söyledin.`;
      }
    }
    if (tur === 'sayma') olcu = [[k.sayilan, 'söylediğin'], [k.dogru, 'doğru'], [k.gercek, 'orada olan']];
    else olcu = [[k.sayilan, 'söylediğin'], [k.dogru, 'yeri doğru'], [k.hedef, 'gereken']];
    let dugmeler;
    if (tur === 'sayma' && k.gecersiz) {
      dugmeler = '<div class="dugme-cift"><button class="btn ikincil" data-eylem="akis-kapat">Kapat</button><button class="btn hafiza" data-eylem="bastan">Başka yerle dene</button></div>';
    } else if (tur === 'yeniYer') {
      dugmeler = '<button class="btn hafiza" data-eylem="akis-kapat">Tamam</button>';
    } else {
      const sonraki = tur === 'sayma' ? 'ayniYer' : 'yeniYer';
      dugmeler = `<button class="btn hafiza" data-eylem="sonraki-adim">Sonraki adım: ${C.EGZERSIZLER[sonraki].ad}</button>
        <button class="btn ikincil" data-eylem="akis-kapat">Bugünlük bitir</button>`;
    }
    return ekranCerceve('hafiza', C.EGZERSIZLER[tur].ad, `
      <div class="sonuc ${sinif}"><div class="sonuc-simge">${simge}</div><h3>${baslik}</h3><p>${alt}</p></div>
      <div class="olcu-izgara">${olcu.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      ${asamaKarti(tur, akis.onceki, akis.sonraki, k)}
      ${tur === 'yeniYer' ? `<h3 class="ara-baslik">Bugün</h3>${adimListesi(null)}` : ''}`, dugmeler);
  }

  /** Sonuç ekranındaki aşama bilgisi. */
  function asamaKarti(tur, onceki, sonraki, k) {
    const sonAsama = sonraki.asama === C.EGZERSIZLER[tur].asamalar.length - 1;
    const satir = n => `<div class="asama-satir"><div class="asama-etiket">Aşama ${sonraki.asama + 1}<small>${C.asamaYazisi(tur, sonraki.asama)}</small></div>${kutular(n)}</div>`;
    let ic;
    if (k.gecersiz) ic = '<p>Bu deneme aşamaya sayılmadı.</p>';
    else if (!k.sayildi) ic = '<p class="buyuk">Alıştırma</p><p>Bu adımın bugünkü sayılan denemesi daha önce yapıldı; bu deneme aşamayı etkilemez.</p>';
    else if (sonraki.gecisler.length > onceki.gecisler.length) {
      ic = sonraki.asama > onceki.asama
        ? `<p class="buyuk">Aşama ${onceki.asama + 1} geçildi!</p><p>Üç gün üst üste tutturdun. Yarından itibaren Aşama ${sonraki.asama + 1}: ${C.asamaYazisi(tur, sonraki.asama)}.</p>`
        : '<p class="buyuk">Son aşamayı üç gün üst üste tutturdun!</p><p>Bundan sonra son aşamayla devam et; kazandığın beceri böyle korunur.</p>';
    } else if (k.basarili) {
      const kalan = 3 - sonraki.seri;
      const ne = sonAsama ? 'son aşama tamamlanır' : '1 nesne artar';
      ic = satir(sonraki.seri) + `<p>${kalan === 1 ? `Yarın da tutarsa ${ne}.` : `${kalan} gün daha üst üste tutarsa ${ne}.`}</p>`;
    } else ic = satir(0) + '<p>Bugün tutmadı; sayaç sıfırlandı. Yarın yeniden dene.</p>';
    return `<div class="asama-kart hafiza">${ic}</div>`;
  }

  function sonrakiAdim() {
    const k = kayitBul(akis.kayitId);
    const ortak = { tur: 'hafiza', oturum: akis.oturum, adim: 'giris', yer1: akis.yer1, gercek1: akis.gercek1 };
    akis = k.tur === 'sayma' ? Object.assign(ortak, { adimTur: 'ayniYer' }) : Object.assign(ortak, { adimTur: 'yeniYer', yer: '' });
    cizAkis();
  }

  // ───────────── Kayıtlar ─────────────

  function cizKayitlar() {
    const gun = bugun();
    const dO = C.odakDurum(veri.kayitlar, gun);
    const odakOzet = `<div class="kart ozet-kart odak"><div class="simge">${SIMGE.odak}</div><div><b>Odaklanma</b>
      <small>${dO.tamamGun} gün tamamlandı${dO.ortalamaKayma7 != null ? ` · son 7 günde ortalama ${C.ondalik(dO.ortalamaKayma7)} kayma` : ''}</small></div></div>`;
    const hafizaOzet = `<div class="kart ozet-kart hafiza"><div class="simge">${SIMGE.hafiza}</div><div><b>Kısa süreli hafıza</b>
      ${C.HAFIZA.map(t => {
        const d = durumu(t, gun);
        return `<small data-ozet="${t}">${C.EGZERSIZLER[t].ad}: Aşama ${d.asama + 1}/${C.EGZERSIZLER[t].asamalar.length} · ${C.asamaYazisi(t, d.asama)}</small>`;
      }).join('')}
      <small data-ozet="yer">${C.farkliYer(veri.kayitlar)} farklı yerde çalıştın</small></div></div>`;
    const liste = veri.kayitlar.slice().sort((a, b) => (a.gun === b.gun ? (b.zaman || 0) - (a.zaman || 0) : a.gun < b.gun ? 1 : -1));
    let govde = '';
    let gunBas = null;
    for (const k of liste) {
      if (k.gun !== gunBas) {
        gunBas = k.gun;
        govde += `<h3 class="gun-baslik">${k.gun === gun ? 'Bugün · ' : ''}${C.tarihYazisi(k.gun)}</h3>`;
      }
      govde += kayitSatiri(k);
    }
    $('#sayfa-kayitlar').innerHTML = `
      <header class="ust"><h1>Kayıtlar</h1></header>
      ${odakOzet}${hafizaOzet}
      ${govde || '<p class="bos">Henüz kayıt yok. İlk egzersizini Bugün sekmesinden başlat.</p>'}`;
  }

  function rozet(k) {
    if (k.gecersiz) return '<span class="rozet uyari">Sayılmadı</span>';
    if (!k.sayildi) return '<span class="rozet">Alıştırma</span>';
    if (k.tur === 'odak') return k.basarili ? '<span class="rozet iyi">Tamamlandı</span>' : '<span class="rozet kotu">Yarıda kaldı</span>';
    return k.basarili ? '<span class="rozet iyi">Tuttu</span>' : '<span class="rozet kotu">Tutmadı</span>';
  }

  function kayitSatiri(k) {
    if (k.olay === 'asama') {
      return `<div class="kayit olay"><div class="kayit-ust"><b>Aşama elle ayarlandı</b></div>
        <div class="kayit-alt">${C.EGZERSIZLER[k.tur].ad}: Aşama ${k.asama + 1} (${C.asamaYazisi(k.tur, k.asama)})</div></div>`;
    }
    if (k.tur === 'odak') {
      const ne = k.basarili ? 'tamamlandı' : k.sebep === 'cikti' ? `${C.sureYazisi(k.sureMs)} sonra yarıda kaldı` : `${C.sureYazisi(k.sureMs)} sonra bitirildi`;
      const yazi = k.yazi && k.yazi.trim()
        ? `<details><summary>Yazı</summary><p class="yazi-metin">${kacis(k.yazi.trim())}</p><button class="kucuk-btn" data-eylem="yazi-paylas" data-id="${k.id}">Paylaş</button></details>`
        : '';
      return `<div class="kayit odak"><div class="kayit-ust"><b>Odaklanma · ${kacis(k.nesne)}</b>${rozet(k)}</div>
        <div class="kayit-alt">${C.sureYazisi(k.hedefSn * 1000)} · ${ne} · ${k.kayma} kayma · en uzun ${C.sureYazisi(k.enUzunMs)}</div>${yazi}</div>`;
    }
    const E = C.EGZERSIZLER[k.tur];
    let alt;
    if (k.tur === 'sayma') {
      alt = `${k.dogru}/${k.gercek} doğru` + (k.kacirilan ? ` · ${k.kacirilan} kaçırıldı` : '') + (k.yanlis ? ` · ${k.yanlis} yanlış` : '');
    } else {
      alt = `${k.dogru} yeri doğru` + (k.yanlis ? ` · ${k.yanlis} yanlış` : '') + (k.gecersiz ? ` · yerde ${k.yerdeki} nesne` : '');
    }
    return `<div class="kayit hafiza"><div class="kayit-ust"><b>${E.ad} · ${kacis(k.yer)}</b>${rozet(k)}</div>
      <div class="kayit-alt">Aşama ${k.asama + 1} · ${C.asamaYazisi(k.tur, k.asama)} · ${alt}</div></div>`;
  }

  // ───────────── Ayarlar ─────────────

  function cizAyarlar() {
    const gun = bugun();
    const ds = {};
    C.HAFIZA.forEach(t => { ds[t] = durumu(t, gun); });
    const secim = t => C.EGZERSIZLER[t].asamalar
      .map((a, i) => `<option value="${i}" ${i === ds[t].asama ? 'selected' : ''}>Aşama ${i + 1} · ${C.asamaYazisi(t, i, true)}</option>`).join('');
    const merdiven = t => {
      const l = C.EGZERSIZLER[t].asamalar;
      return `<div class="merdiven-satir" data-merdiven="${t}"><b>${C.EGZERSIZLER[t].ad}</b>
        <small>${l[0].nesne} nesneden ${l[l.length - 1].nesne} nesneye; her aşamada 1 nesne artar.</small>
        <span class="simdi">Şimdi: Aşama ${ds[t].asama + 1}/${l.length} · ${C.asamaYazisi(t, ds[t].asama)}</span></div>`;
    };
    const surum = kopru('surum');
    $('#sayfa-ayarlar').innerHTML = `
      <header class="ust"><h1>Ayarlar</h1></header>
      <div class="kart">
        <label class="anahtar-satir"><span>Zil sesi<small>Süre başlayınca ve bitince</small></span><input type="checkbox" data-ayar="ses" ${veri.ayar.ses ? 'checked' : ''}><i class="anahtar"></i></label>
        <label class="anahtar-satir"><span>Titreşim<small>Dokununca ve süre bitince</small></span><input type="checkbox" data-ayar="titresim" ${veri.ayar.titresim ? 'checked' : ''}><i class="anahtar"></i></label>
      </div>
      <h2 class="bolum-baslik">Aşamalar</h2>
      <div class="kart">
        ${C.HAFIZA.map(merdiven).join('')}
        <p class="ipucu">Odaklanmanın aşaması yok: her gün ${C.ODAK_DAKIKA} dakika.</p>
      </div>
      <div class="kart">
        <h3>Aşamayı elle ayarla</h3>
        <p class="ipucu">Aşama atlanmaz. Bunu yalnızca kâğıtta geçtiğin aşamaları girmek ya da bir aşama geri dönmek için kullan. O adımın sayacı sıfırlanır.</p>
        ${C.HAFIZA.map(t => `<div class="asama-sec"><label for="asama-${t}">${C.EGZERSIZLER[t].ad}</label><select id="asama-${t}">${secim(t)}</select>
          <button class="kucuk-btn" data-eylem="asama-ayarla" data-tur="${t}">Ayarla</button></div>`).join('')}
      </div>
      <h2 class="bolum-baslik">Kurallar</h2>
      <div class="kart"><ul class="kural-liste">
        <li>Odaklanma her gün ${C.ODAK_DAKIKA} dakikadır. Aklının kaç kez kaydığı ve en uzun kesintisiz odak ilerlemeni gösterir.</li>
        <li>Kısa süreli hafıza üç adımdır: nesne sayma, aynı yerde konum, yeni yerde konum. Her adımda bakış ${C.BAKIS_SN} saniyedir.</li>
        <li>Nesne saymada yerdeki nesnelerin hepsi, hiç yanlış söylenmeden sayılınca tutar.</li>
        <li>Konum adımlarında en az aşamanın istediği kadar nesne yeriyle doğru söylenince ve hiç yanlış yer olmayınca tutar.</li>
        <li>Bir adım üç gün üst üste tutunca 1 nesne artar. Bir gün tutmazsa ya da yapılmazsa o adımın sayacı sıfırlanır.</li>
        <li>Günün yalnızca ilk denemesi sayılır; sonrakiler alıştırmadır.</li>
        <li>Kolaydan zora gidilir; aşama atlanmaz.</li>
      </ul></div>
      <h2 class="bolum-baslik">Yenilikler</h2>
      <div class="kart yenilikler">${YENILIKLER.map(y => `<h3>Sürüm ${kacis(y.surum)}<small>${kacis(y.tarih)}</small></h3>
        <ul class="kural-liste">${y.maddeler.map(m => `<li>${kacis(m)}</li>`).join('')}</ul>`).join('')}</div>
      <h2 class="bolum-baslik">Kayıtlar</h2>
      <div class="kart"><button class="btn tehlike-ikincil" data-eylem="hepsini-sil">Bütün kayıtları sil</button></div>
      <p class="surum">${AD}${surum ? ' ' + kacis(surum) : ''} · SRA Atölye</p>`;
  }

  function asamaAyarla(tur) {
    const sec = $('#asama-' + tur);
    const asama = Number(sec.value);
    const E = C.EGZERSIZLER[tur];
    diyalog({
      baslik: `${E.ad}: Aşama ${asama + 1} olsun mu?`,
      metin: `${C.asamaYazisi(tur, asama)}. Bu aşamanın sayacı sıfırdan başlar.`,
      tamam: 'Ayarla',
    }).then(ok => {
      if (!ok) return;
      veri.kayitlar.push({ id: yeniId(), tur, olay: 'asama', asama, gun: bugun(), zaman: Date.now() });
      kaydet();
      cizAyarlar();
      tost(`${E.ad}: Aşama ${asama + 1}`);
    });
  }

  function hepsiniSil() {
    diyalog({ baslik: 'Bütün kayıtlar silinsin mi?', metin: 'Aşamaların, sayaçların ve yazıların silinir. Bu geri alınamaz.', tamam: 'Sil', tehlike: true })
      .then(ok => {
        if (!ok) return;
        const ayar = veri.ayar;
        veri = bosVeri();
        veri.ayar = ayar;
        kaydet();
        cizAyarlar();
        tost('Kayıtlar silindi.');
      });
  }

  // ───────────── Olaylar ─────────────

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-eylem], [data-sekme]');
    if (!b) return;
    if (b.dataset.sekme) {
      sekmeAc(b.dataset.sekme);
      return;
    }
    switch (b.dataset.eylem) {
      case 'odak-ac': odakAc(); break;
      case 'hafiza-ac': hafizaAc(); break;
      case 'akis-kapat': akisKapatSor(); break;
      case 'nesne-oner': {
        const n = C.nesneOner(veri.kayitlar);
        akis.nesne = n;
        const g = $('#nesne');
        if (g) g.value = n;
        break;
      }
      case 'odak-basla': odakBasla(); break;
      case 'yazi-paylas': {
        const k = kayitBul(b.dataset.id);
        if (k && k.yazi && k.yazi.trim()) paylas(yaziMetni(k));
        break;
      }
      case 'yer-sec': {
        akis.yer = b.dataset.yer;
        const g = $('#yer');
        if (g) g.value = akis.yer;
        yerUyariGuncelle();
        break;
      }
      case 'adim-basla': adimBasla(); break;
      case 'say-artir': {
        akis.sayilan++;
        titret('0,20');
        $('#sayacSayi').textContent = akis.sayilan;
        break;
      }
      case 'say-azalt': {
        akis.sayilan = Math.max(0, akis.sayilan - 1);
        $('#sayacSayi').textContent = akis.sayilan;
        break;
      }
      case 'say-bitti': {
        akis.adim = 'kontrol';
        akis.kacirilan = 0;
        akis.yanlis = 0;
        cizAkis();
        break;
      }
      case 'kacirilan-artir': akis.kacirilan++; kontrolGuncelle(); break;
      case 'kacirilan-azalt': akis.kacirilan = Math.max(0, akis.kacirilan - 1); kontrolGuncelle(); break;
      case 'yanlis-artir': akis.yanlis = Math.min(akis.sayilan, akis.yanlis + 1); kontrolGuncelle(); break;
      case 'yanlis-azalt': akis.yanlis = Math.max(0, akis.yanlis - 1); kontrolGuncelle(); break;
      case 'adim-kaydet': adimKaydet(); break;
      case 'sonraki-adim': sonrakiAdim(); break;
      case 'bastan': bastan(); break;
      case 'asama-ayarla': asamaAyarla(b.dataset.tur); break;
      case 'hepsini-sil': hepsiniSil(); break;
      case 'diyalog-tamam': diyalogKapat(true); break;
      case 'diyalog-iptal': diyalogKapat(false); break;
      default: break;
    }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (!akis) return;
    if (t.id === 'nesne') akis.nesne = t.value;
    else if (t.id === 'yer') {
      akis.yer = t.value;
      yerUyariGuncelle();
    } else if (t.id === 'betimleme') {
      const k = kayitBul(akis.kayitId);
      if (!k) return;
      k.yazi = t.value;
      kaydet();
      const d = $('#yaziDurum');
      if (d) d.textContent = 'Yazı kaydedildi.';
      const p = document.querySelector('#ekran [data-eylem="yazi-paylas"]');
      if (p) p.disabled = !t.value.trim();
    }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.ayar) {
      veri.ayar[t.dataset.ayar] = t.checked;
      kaydet();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !akis) return;
    if (e.target.id === 'nesne' || e.target.id === 'yer') e.target.blur();
  });

  const karanlik = $('#karanlik');
  karanlik.addEventListener('pointerdown', karanlikDokunus);
  document.addEventListener('pointerup', uzunBasBirak);
  document.addEventListener('pointercancel', uzunBasBirak);
  karanlik.addEventListener('contextmenu', e => e.preventDefault());

  // ───────────── Android kabuğunun çağırdıkları ─────────────

  /** Geri tuşu. true: sayfa kendisi kapattı; false: uygulama arka plana gitsin. */
  window.kabukGeri = function () {
    if (diyalogCoz) {
      diyalogKapat(false);
      return true;
    }
    if (akis) {
      if (akis.tur === 'odak' && akis.adim === 'oturum') return true; // erken bitirmek için basılı tutmak gerekir
      akisKapatSor();
      return true;
    }
    if (sekme !== 'bugun') {
      sekmeAc('bugun');
      return true;
    }
    return false;
  };

  /** Uygulama arka plana gitti: odak oturumu yarıda kalır, hafıza bakışı iptal olur. */
  window.kabukArkaPlan = function () {
    if (!akis) return;
    if (akis.tur === 'odak' && akis.adim === 'oturum') odakBitir('cikti');
    else if (akis.tur === 'hafiza' && (akis.adim === 'geri-sayim' || akis.adim === 'bakis')) {
      adimIptal('Bakış sürerken uygulamadan çıktın; deneme kaydedilmedi.');
    }
  };

  window.kabukOnPlan = function () {
    gunKontrol(true);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') window.kabukArkaPlan();
    else window.kabukOnPlan();
  });

  /** Gece yarısı geçince sayfayı yeni güne göre yeniden çizer. */
  function gunKontrol(zorla) {
    const g = bugun();
    if (g !== sonGun || zorla) {
      sonGun = g;
      if (!akis) ciz();
    }
  }
  setInterval(() => gunKontrol(false), 30000);

  window.UYGULAMA = {
    veri: () => veri,
    durum: tur => (tur === 'odak' ? C.odakDurum(veri.kayitlar, bugun()) : durumu(tur)),
    akis: () => akis,
  };
  sekmeAc('bugun');
})();
