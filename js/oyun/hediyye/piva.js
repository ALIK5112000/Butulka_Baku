/* piva.js — "Pivə" hədiyyəsi (koktel.js formatında)
   Hədiyyə pəncərəsində görünməsi üçün window.HediyyeElaveEt(PIVA) ilə qeydiyyatdan keçir.

   Bütün ölçülər videodan (1080x2340 ekran yazısı) kadr-kadr götürülüb:
     - kuzə göndərənin şəklinin üstündə DOLU görünür (≈ 0.1 san), dərhal boşalır
       (şəffaf boş şüşə qalır) və göndərənin şəklindən çıxıb uçur
     - uçarkən kuzənin İÇİ DOLUR: əvvəl dibdə köpük, sonra pivə yuxarı qalxır, üstündə köpük papağı
       (≈ 0.1 → 2.6 san, qeyri-bərabər: əvvəl yavaş, sonra sürətli)
     - uçuş ≈ 4.6 san (easeOutSine: əvvəl sürətli, sonra yavaş), enmə anı (düşmə səsi) ≈ 5.0 san
     - ölçü: əvvəlcə kiçik (≈ 1.06×), tez böyüyür (≈ 1.29×), sonra enərkən kiçilib 1.0× olur
     - alanın şəklinin SAĞ-ALT kənarına enir: eninin ≈ 41%-i şəklin içində, 59%-i kənarda,
       alt tərəfi şəklin alt kənarından ≈ 6px aşağıdadır
     - videoda ürək/bonus effekti YOXDUR
     - qalıcıdır: eyni oyunçuya yeni pivə atılanda 1 san ərzində solub silinir
   Fayllar:
     images/hediyye/piva_pencere.png  (pəncərədə; yoxdursa piva.png istifadə olunur)
     images/hediyye/piva.png          (uçanda; DOLU kuzə, köpüklü, tək-tək kəsilmiş, fonsuz)
     sesler/piva_getme.mp3            (uçuş səsi — videodan kəsilib)
     sesler/piva_dusme.mp3            (düşmə səsi — videodan kəsilib)
*/
(function () {
  'use strict';

  var PIVA = {
    id: 'piva',
    ad: 'Pivə',
    baha: 1,
    qiymet: 1,
    sira: 4,
    sekil: 'images/hediyye/piva_pencere.png',   // HƏDİYYƏ PƏNCƏRƏSİ
    sekiller: ['images/hediyye/pive_transparent.png'],      // UÇAN (dolu kuzə)
    sesAt: 'sesler/piva_getme.mp3',             // uçuş səsi (atılan anda)
    sesDus: 'sesler/piva_dusme.mp3',            // düşmə səsi (enən anda)

    // gul.js bunu oxuyub başqa hədiyyələrin atılanda gülü soldurur.
    sekilUstu: false,

    /* ---- vaxtlar (saniyə) ---- */
    uçuşSaniye: 4.6,        // hərəkət (easeOutSine)
    enmeSaniye: 5.0,        // düşmə səsi başlanğıcdan bu qədər sonra
    qalmaSaniye: 30,        // yeni pivə atılmasa da bu qədər qalıb solur (təhlükəsizlik)
    solmaSaniye: 1.0,       // solma müddəti
    flashSaniye: 0.1,       // əvvəlcə DOLU göründüyü müddət

    /* ---- ölçülər (avatar eninə nisbətən; kuzənin eni = sapı ilə birlikdə) ---- */
    olcuSon: 87 / 184,      // yerə enəndə ≈ 0.473
    carpanBas: 1.06,        // başlanğıcda
    carpanUcus: 1.29,       // uçarkən
    carpanBasSan: 0.7,      // neçənci saniyədə 1.29-a çatır
    kicilmeBasSan: 3.0,     // neçənci saniyədən kiçilməyə başlayır
    kicilmeSonSan: 4.9,     // neçənci saniyədə 1.0-a çatır
    aspect: 87 / 94,        // en / hündürlük (şəkil yüklənəndə faktiki ölçüdən götürülür)

    /* ---- nöqtələr: avatarın mərkəzindən masanın mərkəzinə doğru (avatar eni ilə),
       y isə avatar hündürlüyü ilə. Kuzənin MƏRKƏZİ ---- */
    basX: 0.04, basY: -0.22,       // göndərənin şəklinin üstü
    bitisX: 0.54, bitisY: 0.28,    // alanın şəklinin SAĞ-ALT kənarı

    /* ---- içi dolma: [uçuşun başlanğıcından saniyə, dolma 0..1] ---- */
    dolma: [[0.1, 0], [0.7, 0.2], [1.5, 0.38], [1.9, 0.6], [2.3, 0.85], [2.6, 1]],
    kopukHundur: 0.24,      // köpük papağının maye hündürlüyünə nisbəti

    yolAdi: 'hediyyeUcan'   // Firebase: masalar/<masa>/hediyyeUcan/<uid>/piva/<id>
  };

  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var gozleyenYazilar = [];
  var qalan = {};          // alanUid -> [sprite, ...]

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutSine(t) { return Math.sin(t * Math.PI / 2); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function toplamMs() { return (PIVA.enmeSaniye + 0.5) * 1000; }

  /* ---------- şəkillər ---------- */
  var FILL = null;
  var CW = 128, CH = Math.round(128 / PIVA.aspect);

  PIVA.sekiller.forEach(function (s) {
    var im = new Image();
    im.onload = function () {
      try {
        if (im.naturalWidth && im.naturalHeight) {
          PIVA.aspect = im.naturalWidth / im.naturalHeight;
          CH = Math.round(CW / PIVA.aspect);
        }
        fillHazirla(im);
      } catch (e) { FILL = null; }
    };
    im.src = s;
  });

  // pəncərə şəkli tapılmasa, uçan şəklə keç
  (function () {
    var test = new Image();
    test.onerror = function () {
      console.warn('Pivə: pəncərə şəkli tapılmadı:', PIVA.sekil, '→ piva.png istifadə olunur');
      PIVA.sekil = PIVA.sekiller[0];
      if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(PIVA);
    };
    test.src = PIVA.sekil;
  })();

  /* ---------- DOLMA EFFEKTİ ----------
     piva.png dolu kuzədir. Kuzənin gövdəsindəki pivə (sarı) və köpük (krem-ağ) pikselləri tapılır
     (sap, şüşənin özü toxunulmaz qalır), maye gizlədilir və aşağıdan yuxarı açılır. Mayenin üstündəki
     hissə köpük rəngində göstərilir (videoda əvvəl dibdə ağ köpük görünür). Maye tapılmasa
     effekt söndürülür, kuzə sadəcə dolu uçur. */
  function fillHazirla(im) {
    var c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    var x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, CW, CH);
    var d = x.getImageData(0, 0, CW, CH).data, liq = [], minY = 1e9, maxY = -1;
    var govdeSag = Math.round(CW * 0.70);       // sap bundan sağdadır
    for (var y = 0; y < CH; y++) {
      for (var xx = 0; xx < govdeSag; xx++) {
        var i = (y * CW + xx) * 4;
        var r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        if (a < 200) continue;
        var pivə = r >= 185 && g >= 110 && b <= 110 && (r - b) >= 80;               // sarı pivə
        var kopuk = r >= 225 && g >= 215 && b >= 185 && (r - b) <= 60;              // krem-ağ köpük
        if (pivə || kopuk) {
          liq.push(y * CW + xx);
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (liq.length < 60) { FILL = null; return; }
    liq.sort(function (p, q) { return Math.floor(q / CW) - Math.floor(p / CW); });   // aşağıdan yuxarı
    FILL = { base: new Uint8ClampedArray(d), liq: liq, minY: minY, maxY: maxY, h: CH };
  }

  function yeniSprite() {
    if (FILL && FILL.h === CH) {
      try {
        var cv = document.createElement('canvas');
        cv.width = CW; cv.height = CH;
        var cx = cv.getContext('2d');
        var work = new ImageData(new Uint8ClampedArray(FILL.base), CW, CH);
        var wd = work.data, bs = FILL.base, liq = FILL.liq, n = liq.length;
        var totalH = FILL.maxY - FILL.minY + 1;
        var cap = PIVA.kopukHundur * totalH;
        var rev = 0, fs = 0;
        function yOf(k) { return Math.floor(liq[k] / CW); }
        function orig(k) { var q = liq[k] * 4; wd[q] = bs[q]; wd[q + 1] = bs[q + 1]; wd[q + 2] = bs[q + 2]; wd[q + 3] = bs[q + 3]; }
        function gizli(k) { var q = liq[k] * 4; wd[q] = 255; wd[q + 1] = 255; wd[q + 2] = 255; wd[q + 3] = 38; }
        function kopukRengi(k) { var q = liq[k] * 4; wd[q] = 252; wd[q + 1] = 247; wd[q + 2] = 235; wd[q + 3] = 255; }
        var sp = {
          el: cv,
          all: function () {                        // tam dolu (ilk anlar)
            for (var k = 0; k < n; k++) orig(k);
            rev = n; fs = n;
            cx.putImageData(work, 0, 0);
          },
          none: function () {                       // tam boş
            for (var k = 0; k < n; k++) gizli(k);
            rev = 0; fs = 0;
            cx.putImageData(work, 0, 0);
          },
          set: function (h) {
            h = clamp(h, 0, 1);
            var yLim = FILL.maxY - h * totalH;      // y > yLim olan pikseller görünür
            var deyisdi = false;
            while (rev < n && yOf(rev) > yLim) { kopukRengi(rev); rev++; deyisdi = true; }
            while (fs < rev && (h >= 1 || yOf(fs) > yLim + cap)) { orig(fs); fs++; deyisdi = true; }
            if (deyisdi) cx.putImageData(work, 0, 0);
          }
        };
        sp.all();
        return sp;
      } catch (e) { /* sadə şəkilə keç */ }
    }
    var im = document.createElement('img');
    im.src = PIVA.sekiller[0];
    im.alt = '';
    im.draggable = false;
    return { el: im, all: function () {}, none: function () {}, set: function () {} };
  }

  function dolmaH(san) {
    var t = PIVA.dolma;
    if (san <= t[0][0]) return 0;
    for (var i = 1; i < t.length; i++) {
      if (san <= t[i][0]) {
        var a = t[i - 1], b = t[i];
        return a[1] + (b[1] - a[1]) * (san - a[0]) / (b[0] - a[0]);
      }
    }
    return 1;
  }

  function carpan(san) {
    if (san < PIVA.carpanBasSan)
      return PIVA.carpanBas + (PIVA.carpanUcus - PIVA.carpanBas) * (san / PIVA.carpanBasSan);
    if (san < PIVA.kicilmeBasSan) return PIVA.carpanUcus;
    var k = clamp((san - PIVA.kicilmeBasSan) / (PIVA.kicilmeSonSan - PIVA.kicilmeBasSan), 0, 1);
    return PIVA.carpanUcus + (1 - PIVA.carpanUcus) * k;
  }

  function sesCal(src) {
    if (!src) return;
    try {
      var a = new Audio(src);
      a.volume = 1;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }

  /* ---------- avatar tapma (gul.js / koktel.js ilə eyni məntiq) ---------- */
  function fotoOf(el) {
    if (!el) return null;
    if (el.classList && el.classList.contains('foto')) return el;
    return el.querySelector('.foto') || el;
  }

  function gorunur(el) {
    if (!el || el.isConnected === false) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
    var p = el, n = 0;
    while (p && n++ < 8) {
      var cs = window.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
      p = p.parentElement;
    }
    return true;
  }

  function sekilUrl(el) {
    if (!el) return '';
    if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
    var b = (el.style && el.style.backgroundImage) || window.getComputedStyle(el).backgroundImage || '';
    var m = /url\((['"]?)(.*?)\1\)/.exec(b);
    return m ? m[2] : '';
  }

  function eyniSekil(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length < 8 || b.length < 8) return false;
    return a.slice(-b.length) === b || b.slice(-a.length) === a;
  }

  function avatarTap(uid) {
    if (!uid) return null;
    var s = String(uid).replace(/"/g, '');

    var ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
    for (var i = ortaList.length - 1; i >= 0; i--) {
      var ofoto = fotoOf(ortaList[i]);
      if (gorunur(ofoto)) return ofoto;
    }

    var yerEl = document.querySelector('.yer.dolu[data-uid="' + s + '"]');
    if (yerEl) {
      var yerSekil = sekilUrl(fotoOf(yerEl));
      if (yerSekil) {
        var butunOrta = document.querySelectorAll('#masa .orta');
        for (var j = butunOrta.length - 1; j >= 0; j--) {
          var mf = fotoOf(butunOrta[j]);
          if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
        }
      }
    }

    var yerList = document.querySelectorAll('.yer[data-uid="' + s + '"]');
    for (var k = yerList.length - 1; k >= 0; k--) {
      var yf = fotoOf(yerList[k]);
      if (gorunur(yf)) return yf;
    }

    return yerEl ? fotoOf(yerEl) : null;
  }

  /* avatarın mərkəzindən masanın mərkəzinə doğru ofsetli nöqtə */
  function noqte(el, ox, oy) {
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var d = cx < innerWidth / 2 ? 1 : -1;
    return {
      x: cx + d * ox * r.width,
      y: r.top + r.height / 2 + oy * r.height,
      w: r.width
    };
  }

  /* ---------- yeni pivə atılanda köhnələri solur ---------- */
  function kohneleriSolur(key) {
    var list = qalan[key];
    if (!list) return;
    var now = performance.now();
    list.forEach(function (sp) { if (sp.sol0 === null) sp.sol0 = now; });
  }

  /* ---------- animasiya ---------- */
  function pivaGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var gonderenUid = (typeof gonderen === 'string') ? gonderen : null;
      var alanUid = (typeof alan === 'string') ? alan : null;

      function alanEl() { return alanUid ? avatarTap(alanUid) : fotoOf(alan); }
      function gonderenEl() { return gonderenUid ? avatarTap(gonderenUid) : fotoOf(gonderen); }

      if (!alanEl()) return resolve();

      var key = alanUid || String((alan && alan.getAttribute && alan.getAttribute('data-uid')) || 'x');
      kohneleriSolur(key);

      var sprite = yeniSprite();
      var img = sprite.el;
      img.className = 'hediyye-piva-ucan';
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;object-fit:contain;' +
        'will-change:transform,opacity;opacity:1;visibility:hidden;';
      document.body.appendChild(img);

      var sp = { el: img, sol0: null };
      (qalan[key] = qalan[key] || []).push(sp);

      var baslangicMs = (opts.baslangic || 0) * 1000;
      if (baslangicMs < 500) sesCal(PIVA.sesAt);

      var ucusMs = PIVA.uçuşSaniye * 1000;
      var enmeMs = PIVA.enmeSaniye * 1000;
      var flashMs = PIVA.flashSaniye * 1000;
      var solBasMs = enmeMs + PIVA.qalmaSaniye * 1000;
      var solMs = PIVA.solmaSaniye * 1000;
      var t0 = null;
      var sonBas = null;
      var enmeOldu = false;
      var flashda = true;       // sprite əvvəlcə dolu yaradılır
      var yoxT0 = null;
      var hallolundu = false;

      function bitir() {
        if (img.parentNode) img.parentNode.removeChild(img);
        var l = qalan[key];
        if (l) { var ix = l.indexOf(sp); if (ix >= 0) l.splice(ix, 1); if (!l.length) delete qalan[key]; }
        if (!hallolundu) { hallolundu = true; resolve(); }
      }

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;

        if (!img.isConnected) return bitir();

        if (sp.sol0 === null && ms > solBasMs) sp.sol0 = ts;

        var alpha = 1;
        if (sp.sol0 !== null) {
          alpha = clamp(1 - (ts - sp.sol0) / solMs, 0, 1);
          if (alpha <= 0) return bitir();
        }

        var a = alanEl();
        if (!a || !gorunur(a)) {
          img.style.visibility = 'hidden';
          if (ms > enmeMs) {
            if (yoxT0 === null) yoxT0 = ts;
            if (ts - yoxT0 > 1500) return bitir();   // oyunçu masadan getdi
          }
          return requestAnimationFrame(kadr);
        }
        yoxT0 = null;

        var bit = noqte(a, PIVA.bitisX, PIVA.bitisY);

        var g = gonderenEl();
        var bas;
        if (g && gorunur(g)) {
          bas = noqte(g, PIVA.basX, PIVA.basY);
          sonBas = bas;
        } else {
          bas = sonBas || { x: innerWidth / 2, y: innerHeight * 0.65, w: bit.w };
        }

        var san = ms / 1000;
        var p = easeOutSine(clamp(ms / ucusMs, 0, 1));
        var cx = bas.x + (bit.x - bas.x) * p;
        var cy = bas.y + (bit.y - bas.y) * p;

        var w = bit.w * PIVA.olcuSon * carpan(san);
        var h = w / PIVA.aspect;

        // ilk anlarda dolu, sonra boşalır və yenidən dolur
        if (ms < flashMs) {
          if (!flashda) { sprite.all(); flashda = true; }
        } else {
          if (flashda) { sprite.none(); flashda = false; }
          sprite.set(dolmaH(san));
        }

        img.style.width = w + 'px';
        img.style.height = h + 'px';
        img.style.opacity = alpha;
        img.style.visibility = 'visible';
        img.style.transform = 'translate(' + (cx - w / 2) + 'px,' + (cy - h / 2) + 'px)';

        if (!enmeOldu && ms >= enmeMs) {
          enmeOldu = true;
          sesCal(PIVA.sesDus);
          if (!hallolundu) { hallolundu = true; resolve(); }
        }

        requestAnimationFrame(kadr);
      }
      requestAnimationFrame(kadr);
    });
  }

  /* ---------- Firebase: masadakı hamıya göstər ---------- */
  function yaz(alanUid, gonderenUid, paketId) {
    var uidStr = String(alanUid);
    goruldu[uidStr + '_' + paketId] = true;

    if (!db) {
      gozleyenYazilar.push({ alanUid: uidStr, gonderenUid: gonderenUid, paketId: paketId });
      return;
    }

    var yol = db.yol + '/' + uidStr + '/piva/' + paketId;
    db.set(db.ref(db.rtdb, yol), {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Pivə: bazaya yazılmadı', e); });

    setTimeout(function () {
      db.remove(db.ref(db.rtdb, yol)).catch(function () {});
    }, toplamMs() + 1500);
  }

  function bazadanGoster(uid, g, deneme) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    if (!avatarTap(uidStr)) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uidStr, g, deneme + 1); }, 300);
      return;
    }
    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas * 1000 >= toplamMs()) return;
    pivaGonder(g.kimden || uidStr, uidStr, { baslangic: yas });
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (uid) {
        var node = (data[uid] || {}).piva;
        if (!node || typeof node !== 'object') return;
        Object.keys(node).forEach(function (paketId) {
          var g = node[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;
          if (goruldu[acar]) return;
          goruldu[acar] = true;

          var yas = (serverVaxt() - g.vaxt) / 1000;
          if (yas * 1000 > toplamMs() + 5000) {   // köhnə qalıq
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/piva/' + paketId)).catch(function () {});
            return;
          }
          bazadanGoster(uid, g, 0);
        });
      });
    });
  }

  Promise.all([
    import('../../core/firebase.js'),
    import('../../core/config.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')
  ]).then(function (m) {
    db = {
      rtdb: m[0].rtdb,
      ref: m[2].ref,
      set: m[2].set,
      remove: m[2].remove,
      onValue: m[2].onValue,
      serverTimestamp: m[2].serverTimestamp,
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/' + PIVA.yolAdi
    };
    dinle();

    while (gozleyenYazilar.length > 0) {
      var it = gozleyenYazilar.shift();
      yaz(it.alanUid, it.gonderenUid, it.paketId);
    }
  }).catch(function (e) {
    console.warn('Pivə: Firebase sinxronu qoşulmadı', e);
  });

  /* ---------- hədiyyə API-si (gul.js / koktel.js ilə eyni) ---------- */
  PIVA.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, paketId);
          pivaGonder(gonderenUid || uid, uid, {});
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  PIVA.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return pivaGonder(d.gonderen || d.alan, d.alan, {});
  };

  /* ---------- hədiyyə pəncərəsinə qeydiyyat ---------- */
  var qeydli = false;
  function qeydiyyat() {
    if (qeydli) return true;
    if (typeof window.HediyyeElaveEt !== 'function') return false;
    window.HediyyeElaveEt(PIVA);
    qeydli = true;
    return true;
  }

  if (!qeydiyyat()) {
    var deneme = 0;
    var iv = setInterval(function () {
      if (qeydiyyat() || ++deneme > 50) clearInterval(iv);
    }, 200);
  }

  window.PIVA_HEDIYYE = PIVA;
  window.pivaGonder = pivaGonder;
})();
